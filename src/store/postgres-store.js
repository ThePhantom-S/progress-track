import pg from 'pg';
import {
  buildTeamSummaryFromData,
  httpError,
  normalizeTopicsPayload,
  sanitizeUser,
  sortAssignments
} from './helpers.js';

const { Pool } = pg;

function shouldUseSsl(connectionString) {
  if (process.env.PGSSLMODE === 'disable') return false;
  try {
    const parsed = new URL(connectionString);
    return parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1';
  } catch {
    return true;
  }
}

export function createPostgresStore({ connectionString, pool: externalPool } = {}) {
  const pool =
    externalPool ||
    new Pool({
      connectionString,
      ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false,
      connectionTimeoutMillis: 10_000
    });

  let schemaReadyPromise = null;
  function ensureTaskColumns() {
    if (!schemaReadyPromise) {
      schemaReadyPromise = (async () => {
        await pool.query(
          "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS phase TEXT NOT NULL DEFAULT 'General'"
        );
        await pool.query(
          "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS technology TEXT NOT NULL DEFAULT 'General'"
        );
        await pool.query(
          'CREATE INDEX IF NOT EXISTS idx_tasks_phase ON tasks(phase)'
        );
        await pool.query(
          'CREATE INDEX IF NOT EXISTS idx_tasks_technology ON tasks(technology)'
        );
      })().catch((err) => {
        schemaReadyPromise = null;
        throw err;
      });
    }
    return schemaReadyPromise;
  }

  async function withTransaction(fn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async function attachGeneralTasksToMember(client, userId) {
    const { rows } = await client.query(
      "SELECT id FROM tasks WHERE assignment_type = 'general'"
    );
    if (rows.length === 0) return;
    await client.query(
      `INSERT INTO task_assignments (task_id, user_id, status)
       SELECT id, $1, 'pending'
       FROM tasks
       WHERE assignment_type = 'general'
       ON CONFLICT (task_id, user_id) DO NOTHING`,
      [userId]
    );
  }

  return {
    kind: 'postgres',

    async close() {
      await pool.end();
    },

    async hasAnyUser() {
      const { rows } = await pool.query('SELECT 1 FROM users LIMIT 1');
      return rows.length > 0;
    },

    async createInitialLeader({ name, email, passwordHash, role = 'leader' }) {
      return withTransaction(async (client) => {
        await client.query('LOCK TABLE users IN EXCLUSIVE MODE');
        const existing = await client.query('SELECT 1 FROM users LIMIT 1');
        if (existing.rows.length > 0) {
          throw httpError(403, 'Initial setup has already been completed.');
        }
        const { rows } = await client.query(
          `INSERT INTO users (name, email, password_hash, role)
           VALUES ($1, $2, $3, $4)
           RETURNING id, name, email, role, created_at`,
          [name, email, passwordHash, role]
        );
        return sanitizeUser(rows[0]);
      });
    },

    async pruneExpiredSessions() {
      await pool.query('DELETE FROM sessions WHERE expires_at <= NOW()');
    },

    async findUserByEmail(email) {
      const { rows } = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [
        email
      ]);
      return rows[0] || null;
    },

    async findUserById(id) {
      const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
      return rows[0] || null;
    },

    async createUser({ name, email, passwordHash, role = 'member' }) {
      return withTransaction(async (client) => {
        const existing = await client.query(
          'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
          [email]
        );
        if (existing.rows.length > 0) {
          throw httpError(409, 'An account with that email already exists.');
        }

        const { rows } = await client.query(
          `INSERT INTO users (name, email, password_hash, role)
           VALUES ($1, $2, $3, $4)
           RETURNING id, name, email, role, created_at`,
          [name, email, passwordHash, role]
        );
        const created = rows[0];
        if (role === 'member') {
          await attachGeneralTasksToMember(client, created.id);
        }
        return sanitizeUser(created);
      });
    },

    async updateUserRole(targetId, role) {
      return withTransaction(async (client) => {
        const targetRes = await client.query('SELECT * FROM users WHERE id = $1', [targetId]);
        const targetUser = targetRes.rows[0];
        if (!targetUser) {
          throw httpError(404, 'User not found.');
        }

        if ((targetUser.role === 'leader' || targetUser.role === 'admin') && role === 'member') {
          const countRes = await client.query(
            "SELECT COUNT(*)::int AS c FROM users WHERE role IN ('leader', 'admin')"
          );
          if (countRes.rows[0].c <= 1) {
            throw httpError(400, 'Cannot demote the last remaining leader/admin.');
          }
        }

        const { rows } = await client.query(
          `UPDATE users SET role = $1 WHERE id = $2
           RETURNING id, name, email, role, created_at`,
          [role, targetId]
        );
        if (role === 'member') {
          await attachGeneralTasksToMember(client, targetId);
        }
        return sanitizeUser(rows[0]);
      });
    },

    async createSession(sessionId, userId, expiresAt) {
      await pool.query(
        'INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)',
        [sessionId, userId, expiresAt]
      );
    },

    async getSessionUser(sessionId) {
      const { rows } = await pool.query(
        `SELECT u.id, u.name, u.email, u.role, u.created_at, s.id AS session_id, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.id = $1`,
        [sessionId]
      );
      const row = rows[0];
      if (!row) return null;

      if (new Date(row.expires_at).getTime() <= Date.now()) {
        await pool.query('DELETE FROM sessions WHERE id = $1', [sessionId]);
        return null;
      }

      return {
        ...sanitizeUser(row),
        session_id: row.session_id
      };
    },

    async deleteSession(sessionId) {
      if (!sessionId) return;
      await pool.query('DELETE FROM sessions WHERE id = $1', [sessionId]);
    },

    async listTeamWithProgress() {
      await ensureTaskColumns();
      const [usersRes, assignRes, tasksRes] = await Promise.all([
        pool.query('SELECT id, name, email, role, created_at FROM users'),
        pool.query('SELECT task_id, user_id, status FROM task_assignments'),
        pool.query('SELECT id, phase, technology FROM tasks')
      ]);
      return buildTeamSummaryFromData(usersRes.rows, assignRes.rows, tasksRes.rows);
    },

    async listTasksForUser(currentUser) {
      await ensureTaskColumns();
      const isManager = currentUser.role === 'leader' || currentUser.role === 'admin';
      const myRes = await pool.query(
        `SELECT
           ta.id AS assignment_id,
           ta.task_id,
           ta.user_id,
           ta.status,
           ta.progress_note,
           ta.completed_at,
           ta.updated_at,
           t.phase,
           t.technology,
           t.title,
           t.description,
           t.assignment_type,
           t.priority,
           TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date,
           t.created_at,
           creator.name AS created_by_name,
           creator.role AS created_by_role
         FROM task_assignments ta
         JOIN tasks t ON t.id = ta.task_id
         JOIN users creator ON creator.id = t.created_by
         WHERE ta.user_id = $1`,
        [currentUser.id]
      );

      const myAssignments = sortAssignments(
        myRes.rows.map((r) => ({
          ...r,
          assignment_id: Number(r.assignment_id),
          task_id: Number(r.task_id),
          user_id: Number(r.user_id)
        }))
      );

      const tasksRes = isManager
        ? await pool.query(
            `SELECT
               t.id, t.phase, t.technology, t.title, t.description, t.assignment_type, t.priority,
               TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date,
               t.created_by, t.created_at,
               creator.name AS created_by_name, creator.role AS created_by_role
             FROM tasks t
             JOIN users creator ON creator.id = t.created_by
             ORDER BY t.created_at ASC, t.id ASC`
          )
        : await pool.query(
            `SELECT DISTINCT
               t.id, t.phase, t.technology, t.title, t.description, t.assignment_type, t.priority,
               TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date,
               t.created_by, t.created_at,
               creator.name AS created_by_name, creator.role AS created_by_role
             FROM tasks t
             JOIN users creator ON creator.id = t.created_by
             LEFT JOIN task_assignments ta ON ta.task_id = t.id
             WHERE t.assignment_type = 'general' OR ta.user_id = $1
             ORDER BY t.created_at ASC, t.id ASC`,
            [currentUser.id]
          );

      const taskIds = tasksRes.rows.map((t) => Number(t.id));
      const assigneesByTask = new Map();
      if (taskIds.length > 0) {
        const assigneesRes = await pool.query(
          `SELECT
             ta.id AS assignment_id,
             ta.task_id,
             ta.user_id,
             u.name AS user_name,
             u.role AS user_role,
             ta.status,
             ta.progress_note,
             ta.completed_at,
             ta.updated_at
           FROM task_assignments ta
           JOIN users u ON u.id = ta.user_id
           WHERE ta.task_id = ANY($1::bigint[])
           ORDER BY LOWER(u.name) ASC`,
          [taskIds]
        );
        for (const a of assigneesRes.rows) {
          const tid = Number(a.task_id);
          if (!assigneesByTask.has(tid)) assigneesByTask.set(tid, []);
          assigneesByTask.get(tid).push({
            assignment_id: Number(a.assignment_id),
            user_id: Number(a.user_id),
            user_name: a.user_name,
            user_role: a.user_role,
            status: a.status,
            progress_note: a.progress_note || '',
            completed_at: a.completed_at,
            updated_at: a.updated_at
          });
        }
      }

      const teamTasks = tasksRes.rows.map((task) => {
        const tid = Number(task.id);
        const assignees = assigneesByTask.get(tid) || [];
        const total = assignees.length;
        const completed = assignees.filter((a) => a.status === 'completed').length;
        return {
          ...task,
          id: tid,
          created_by: Number(task.created_by),
          total_assignees: total,
          completed_assignees: completed,
          completion_rate: total > 0 ? Math.round((completed / total) * 100) : 0,
          assignees: isManager
            ? assignees
            : assignees.map((a) => ({
                user_id: a.user_id,
                user_name: a.user_name,
                status: a.status,
                completed_at: a.completed_at
              }))
        };
      });

      return { myAssignments, teamTasks };
    },

    async createTask({
      phase,
      technology,
      topics,
      title,
      description,
      assignmentType,
      priority,
      dueDate,
      createdBy,
      includeLeaders = false,
      assigneeIds = []
    }) {
      await ensureTaskColumns();
      const normalized = normalizeTopicsPayload({ phase, technology, topics, title, description });

      return withTransaction(async (client) => {
        let targetUserIds = [];
        if (assignmentType === 'general') {
          const rows = (
            await client.query(
              includeLeaders
                ? 'SELECT id FROM users'
                : "SELECT id FROM users WHERE role = 'member'"
            )
          ).rows;
          targetUserIds = rows.map((r) => Number(r.id));
          if (targetUserIds.length === 0) {
            targetUserIds = (await client.query('SELECT id FROM users')).rows.map((r) =>
              Number(r.id)
            );
          }
        } else {
          const uniqueIds = [
            ...new Set(assigneeIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))
          ];
          if (uniqueIds.length === 0) {
            throw httpError(400, 'Select at least one team member for an individual assignment.');
          }
          const validRes = await client.query(
            'SELECT id FROM users WHERE id = ANY($1::bigint[])',
            [uniqueIds]
          );
          if (validRes.rows.length !== uniqueIds.length) {
            throw httpError(400, 'One or more selected assignees do not exist.');
          }
          targetUserIds = uniqueIds;
        }

        const createdTasks = [];
        for (const topic of normalized.topics) {
          const taskRes = await client.query(
            `INSERT INTO tasks (phase, technology, title, description, assignment_type, priority, due_date, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING id, phase, technology, title, description, assignment_type, priority,
                       TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date, created_by, created_at`,
            [
              normalized.phase,
              normalized.technology,
              topic.title,
              topic.description,
              assignmentType,
              priority,
              dueDate,
              createdBy
            ]
          );
          const task = {
            ...taskRes.rows[0],
            id: Number(taskRes.rows[0].id),
            created_by: Number(taskRes.rows[0].created_by)
          };
          createdTasks.push(task);

          if (targetUserIds.length > 0) {
            await client.query(
              `INSERT INTO task_assignments (task_id, user_id, status)
               SELECT $1, UNNEST($2::bigint[]), 'pending'`,
              [task.id, targetUserIds]
            );
          }
        }

        return {
          phase: normalized.phase,
          technology: normalized.technology,
          tasks: createdTasks,
          task: createdTasks[0],
          createdCount: createdTasks.length,
          assignedCount: targetUserIds.length
        };
      });
    },

    async updateTask(taskId, updates) {
      await ensureTaskColumns();
      const existingRes = await pool.query('SELECT * FROM tasks WHERE id = $1', [taskId]);
      const existing = existingRes.rows[0];
      if (!existing) throw httpError(404, 'Task not found.');

      const phase = updates.phase ?? existing.phase ?? 'General';
      const technology = updates.technology ?? existing.technology;
      const title = updates.title ?? existing.title;
      const description = updates.description ?? existing.description;
      const priority = updates.priority ?? existing.priority;
      const dueDate = updates.dueDate === undefined ? existing.due_date : updates.dueDate;

      const { rows } = await pool.query(
        `UPDATE tasks
         SET phase = $1, technology = $2, title = $3, description = $4, priority = $5, due_date = $6
         WHERE id = $7
         RETURNING id, phase, technology, title, description, assignment_type, priority,
                   TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date, created_by, created_at`,
        [phase, technology, title, description, priority, dueDate, taskId]
      );
      return {
        ...rows[0],
        id: Number(rows[0].id),
        created_by: Number(rows[0].created_by)
      };
    },

    async deleteTask(taskId) {
      const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1', [taskId]);
      if (rowCount === 0) throw httpError(404, 'Task not found.');
    },

    async getAssignmentById(assignmentId) {
      const { rows } = await pool.query('SELECT * FROM task_assignments WHERE id = $1', [
        assignmentId
      ]);
      return rows[0] || null;
    },

    async updateAssignment(assignmentId, { status, progressNote, completedAt }) {
      const { rows } = await pool.query(
        `UPDATE task_assignments
         SET status = $1, progress_note = $2, completed_at = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [status, progressNote, completedAt, assignmentId]
      );
      return rows[0];
    }
  };
}
