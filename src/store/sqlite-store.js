import { attachGeneralTasksToMember } from '../db.js';
import {
  buildTeamSummaryFromData,
  httpError,
  normalizeTopicsPayload,
  sanitizeUser,
  sortAssignments
} from './helpers.js';

export function createSqliteStore(db) {
  return {
    kind: 'sqlite',

    async close() {
      db.close();
    },

    async hasAnyUser() {
      const row = db.prepare('SELECT 1 AS exists_flag FROM users LIMIT 1').get();
      return Boolean(row);
    },

    async createInitialLeader({ name, email, passwordHash, role = 'leader' }) {
      db.exec('BEGIN IMMEDIATE;');
      try {
        const existing = db.prepare('SELECT 1 AS exists_flag FROM users LIMIT 1').get();
        if (existing) {
          throw httpError(403, 'Initial setup has already been completed.');
        }
        const result = db
          .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
          .run(name, email, passwordHash, role);
        const newUserId = Number(result.lastInsertRowid);
        db.exec('COMMIT;');
        return sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(newUserId));
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    },

    async pruneExpiredSessions() {
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
    },

    async findUserByEmail(email) {
      return db.prepare('SELECT * FROM users WHERE email = ?').get(email) || null;
    },

    async findUserById(id) {
      return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
    },

    async createUser({ name, email, passwordHash, role = 'member' }) {
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) {
        throw httpError(409, 'An account with that email already exists.');
      }

      let newUserId;
      db.exec('BEGIN;');
      try {
        const result = db
          .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
          .run(name, email, passwordHash, role);
        newUserId = Number(result.lastInsertRowid);
        if (role === 'member') {
          attachGeneralTasksToMember(db, newUserId);
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      return sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(newUserId));
    },

    async updateUserRole(targetId, role) {
      const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
      if (!targetUser) {
        throw httpError(404, 'User not found.');
      }

      if ((targetUser.role === 'leader' || targetUser.role === 'admin') && role === 'member') {
        const leaderAdminCount = db
          .prepare("SELECT COUNT(*) AS c FROM users WHERE role IN ('leader', 'admin')")
          .get().c;
        if (leaderAdminCount <= 1) {
          throw httpError(400, 'Cannot demote the last remaining leader/admin.');
        }
      }

      db.exec('BEGIN;');
      try {
        db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetId);
        if (role === 'member') {
          attachGeneralTasksToMember(db, targetId);
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      return sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(targetId));
    },

    async createSession(sessionId, userId, expiresAt) {
      db.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)').run(
        sessionId,
        userId,
        expiresAt
      );
    },

    async getSessionUser(sessionId) {
      const row = db
        .prepare(
          `SELECT u.id, u.name, u.email, u.role, u.created_at, s.id AS session_id, s.expires_at
           FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.id = ?`
        )
        .get(sessionId);

      if (!row) return null;
      if (new Date(row.expires_at).getTime() <= Date.now()) {
        db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
        return null;
      }

      return {
        ...sanitizeUser(row),
        session_id: row.session_id
      };
    },

    async deleteSession(sessionId) {
      if (!sessionId) return;
      db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
    },

    async listTeamWithProgress() {
      const users = db.prepare('SELECT id, name, email, role, created_at FROM users').all();
      const assignments = db.prepare('SELECT task_id, user_id, status FROM task_assignments').all();
      const tasks = db.prepare('SELECT id, phase, technology FROM tasks').all();
      return buildTeamSummaryFromData(users, assignments, tasks);
    },

    async listTasksForUser(currentUser) {
      const isManager = currentUser.role === 'leader' || currentUser.role === 'admin';
      const myRows = db
        .prepare(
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
             t.due_date,
             t.created_at,
             creator.name AS created_by_name,
             creator.role AS created_by_role
           FROM task_assignments ta
           JOIN tasks t ON t.id = ta.task_id
           JOIN users creator ON creator.id = t.created_by
           WHERE ta.user_id = ?`
        )
        .all(currentUser.id);

      const myAssignments = sortAssignments(myRows);

      const visibleTasks = isManager
        ? db
            .prepare(
              `SELECT t.*, creator.name AS created_by_name, creator.role AS created_by_role
               FROM tasks t
               JOIN users creator ON creator.id = t.created_by
               ORDER BY t.created_at ASC, t.id ASC`
            )
            .all()
        : db
            .prepare(
              `SELECT DISTINCT t.*, creator.name AS created_by_name, creator.role AS created_by_role
               FROM tasks t
               JOIN users creator ON creator.id = t.created_by
               LEFT JOIN task_assignments ta ON ta.task_id = t.id
               WHERE t.assignment_type = 'general' OR ta.user_id = ?
               ORDER BY t.created_at ASC, t.id ASC`
            )
            .all(currentUser.id);

      const assigneesStmt = db.prepare(
        `SELECT
           ta.id AS assignment_id,
           ta.user_id,
           u.name AS user_name,
           u.role AS user_role,
           ta.status,
           ta.progress_note,
           ta.completed_at,
           ta.updated_at
         FROM task_assignments ta
         JOIN users u ON u.id = ta.user_id
         WHERE ta.task_id = ?
         ORDER BY u.name COLLATE NOCASE ASC`
      );

      const teamTasks = visibleTasks.map((task) => {
        const assignees = assigneesStmt.all(task.id);
        const total = assignees.length;
        const completed = assignees.filter((a) => a.status === 'completed').length;
        return {
          ...task,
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
      const normalized = normalizeTopicsPayload({ phase, technology, topics, title, description });

      let targetUserIds = [];
      if (assignmentType === 'general') {
        const rows = includeLeaders
          ? db.prepare('SELECT id FROM users').all()
          : db.prepare("SELECT id FROM users WHERE role = 'member'").all();
        targetUserIds = rows.map((r) => r.id);
        if (targetUserIds.length === 0) {
          targetUserIds = db.prepare('SELECT id FROM users').all().map((r) => r.id);
        }
      } else {
        const uniqueIds = [...new Set(assigneeIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
        if (uniqueIds.length === 0) {
          throw httpError(400, 'Select at least one team member for an individual assignment.');
        }
        const placeholders = uniqueIds.map(() => '?').join(', ');
        const validUsers = db
          .prepare(`SELECT id FROM users WHERE id IN (${placeholders})`)
          .all(...uniqueIds);
        if (validUsers.length !== uniqueIds.length) {
          throw httpError(400, 'One or more selected assignees do not exist.');
        }
        targetUserIds = uniqueIds;
      }

      const createdTaskIds = [];
      db.exec('BEGIN;');
      try {
        const insertTaskStmt = db.prepare(
          `INSERT INTO tasks (phase, technology, title, description, assignment_type, priority, due_date, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        const assignStmt = db.prepare(
          `INSERT INTO task_assignments (task_id, user_id, status) VALUES (?, ?, 'pending')`
        );

        for (const topic of normalized.topics) {
          const taskResult = insertTaskStmt.run(
            normalized.phase,
            normalized.technology,
            topic.title,
            topic.description,
            assignmentType,
            priority,
            dueDate,
            createdBy
          );
          const createdTaskId = Number(taskResult.lastInsertRowid);
          createdTaskIds.push(createdTaskId);

          for (const uid of targetUserIds) {
            assignStmt.run(createdTaskId, uid);
          }
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      const placeholders = createdTaskIds.map(() => '?').join(', ');
      const tasks = db
        .prepare(`SELECT * FROM tasks WHERE id IN (${placeholders}) ORDER BY id ASC`)
        .all(...createdTaskIds);
      return {
        phase: normalized.phase,
        technology: normalized.technology,
        tasks,
        task: tasks[0],
        createdCount: tasks.length,
        assignedCount: targetUserIds.length
      };
    },

    async updateTask(taskId, updates) {
      const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
      if (!existing) throw httpError(404, 'Task not found.');

      const phase = updates.phase ?? existing.phase ?? 'General';
      const technology = updates.technology ?? existing.technology;
      const title = updates.title ?? existing.title;
      const description = updates.description ?? existing.description;
      const priority = updates.priority ?? existing.priority;
      const dueDate = updates.dueDate === undefined ? existing.due_date : updates.dueDate;

      db.prepare(
        'UPDATE tasks SET phase = ?, technology = ?, title = ?, description = ?, priority = ?, due_date = ? WHERE id = ?'
      ).run(phase, technology, title, description, priority, dueDate, taskId);

      return db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    },

    async deleteTask(taskId) {
      const existing = db.prepare('SELECT id FROM tasks WHERE id = ?').get(taskId);
      if (!existing) throw httpError(404, 'Task not found.');
      db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
    },

    async getAssignmentById(assignmentId) {
      return db.prepare('SELECT * FROM task_assignments WHERE id = ?').get(assignmentId) || null;
    },

    async updateAssignment(assignmentId, { status, progressNote, completedAt }) {
      db.prepare(
        `UPDATE task_assignments
         SET status = ?, progress_note = ?, completed_at = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(status, progressNote, completedAt, assignmentId);

      return db.prepare('SELECT * FROM task_assignments WHERE id = ?').get(assignmentId);
    }
  };
}
