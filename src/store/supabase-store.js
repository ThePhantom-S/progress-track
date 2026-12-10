import { createClient } from '@supabase/supabase-js';
import {
  buildTeamSummaryFromData,
  httpError,
  normalizeTopicsPayload,
  sanitizeUser,
  sortAssignments
} from './helpers.js';

function unwrap(result, fallbackMessage) {
  if (result.error) {
    const err = new Error(result.error.message || fallbackMessage);
    if (result.error.code === '23505') {
      err.status = 409;
    }
    throw err;
  }
  return result.data;
}

export function createSupabaseStore({ url, serviceRoleKey, client } = {}) {
  const supabase =
    client ||
    createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

  async function attachGeneralTasksToMember(userId) {
    const generalTasks = unwrap(
      await supabase.from('tasks').select('id').eq('assignment_type', 'general'),
      'Failed to load general tasks.'
    );

    if (!generalTasks || generalTasks.length === 0) return;

    const rows = generalTasks.map((t) => ({
      task_id: t.id,
      user_id: userId,
      status: 'pending'
    }));

    unwrap(
      await supabase
        .from('task_assignments')
        .upsert(rows, { onConflict: 'task_id,user_id', ignoreDuplicates: true }),
      'Failed to attach general tasks.'
    );
  }

  return {
    kind: 'supabase',

    async close() {},

    async hasAnyUser() {
      const rows = unwrap(
        await supabase.from('users').select('id').limit(1),
        'Failed to check initial setup status.'
      );
      return rows.length > 0;
    },

    async createInitialLeader({ name, email, passwordHash, role = 'leader' }) {
      const existing = unwrap(
        await supabase.from('users').select('id').limit(1),
        'Failed to check initial setup status.'
      );
      if (existing.length > 0) {
        throw httpError(403, 'Initial setup has already been completed.');
      }

      const created = unwrap(
        await supabase
          .from('users')
          .insert({ name, email, password_hash: passwordHash, role })
          .select('id, name, email, role, created_at')
          .single(),
        'Failed to create initial leader account.'
      );
      return sanitizeUser(created);
    },

    async pruneExpiredSessions() {
      const nowIso = new Date().toISOString();
      const expired = unwrap(
        await supabase.from('sessions').select('id, expires_at'),
        'Failed to inspect sessions.'
      ).filter((s) => s.expires_at <= nowIso);

      if (expired.length > 0) {
        unwrap(
          await supabase
            .from('sessions')
            .delete()
            .in(
              'id',
              expired.map((s) => s.id)
            ),
          'Failed to prune expired sessions.'
        );
      }
    },

    async findUserByEmail(email) {
      return unwrap(
        await supabase.from('users').select('*').eq('email', email).maybeSingle(),
        'Failed to query user by email.'
      );
    },

    async findUserById(id) {
      return unwrap(
        await supabase.from('users').select('*').eq('id', id).maybeSingle(),
        'Failed to query user by ID.'
      );
    },

    async createUser({ name, email, passwordHash, role = 'member' }) {
      const existing = unwrap(
        await supabase.from('users').select('id').eq('email', email).maybeSingle(),
        'Failed to verify email uniqueness.'
      );
      if (existing) {
        throw httpError(409, 'An account with that email already exists.');
      }

      const created = unwrap(
        await supabase
          .from('users')
          .insert({ name, email, password_hash: passwordHash, role })
          .select('id, name, email, role, created_at')
          .single(),
        'Failed to create user.'
      );

      if (role === 'member') {
        await attachGeneralTasksToMember(created.id);
      }

      return sanitizeUser(created);
    },

    async updateUserRole(targetId, role) {
      const targetUser = unwrap(
        await supabase.from('users').select('*').eq('id', targetId).maybeSingle(),
        'Failed to find user.'
      );
      if (!targetUser) {
        throw httpError(404, 'User not found.');
      }

      if ((targetUser.role === 'leader' || targetUser.role === 'admin') && role === 'member') {
        const managers = unwrap(
          await supabase.from('users').select('id').in('role', ['leader', 'admin']),
          'Failed to check leader/admin count.'
        );
        if (managers.length <= 1) {
          throw httpError(400, 'Cannot demote the last remaining leader/admin.');
        }
      }

      const updated = unwrap(
        await supabase
          .from('users')
          .update({ role })
          .eq('id', targetId)
          .select('id, name, email, role, created_at')
          .single(),
        'Failed to update user role.'
      );

      if (role === 'member') {
        await attachGeneralTasksToMember(targetId);
      }

      return sanitizeUser(updated);
    },

    async createSession(sessionId, userId, expiresAt) {
      unwrap(
        await supabase
          .from('sessions')
          .insert({ id: sessionId, user_id: userId, expires_at: expiresAt }),
        'Failed to create session.'
      );
    },

    async getSessionUser(sessionId) {
      const session = unwrap(
        await supabase
          .from('sessions')
          .select('id, user_id, expires_at')
          .eq('id', sessionId)
          .maybeSingle(),
        'Failed to load session.'
      );

      if (!session) return null;
      if (new Date(session.expires_at).getTime() <= Date.now()) {
        await supabase.from('sessions').delete().eq('id', sessionId);
        return null;
      }

      const user = unwrap(
        await supabase
          .from('users')
          .select('id, name, email, role, created_at')
          .eq('id', session.user_id)
          .maybeSingle(),
        'Failed to load session user.'
      );

      if (!user) return null;
      return {
        ...sanitizeUser(user),
        session_id: session.id
      };
    },

    async deleteSession(sessionId) {
      if (!sessionId) return;
      unwrap(
        await supabase.from('sessions').delete().eq('id', sessionId),
        'Failed to delete session.'
      );
    },

    async listTeamWithProgress() {
      const [usersRes, assignRes, tasksRes] = await Promise.all([
        supabase.from('users').select('id, name, email, role, created_at'),
        supabase.from('task_assignments').select('task_id, user_id, status'),
        supabase.from('tasks').select('id, phase, technology')
      ]);
      const users = unwrap(usersRes, 'Failed to fetch team users.');
      const assignments = unwrap(assignRes, 'Failed to fetch task assignments.');
      const tasks = unwrap(tasksRes, 'Failed to fetch tasks.');
      return buildTeamSummaryFromData(users, assignments, tasks);
    },

    async listTasksForUser(currentUser) {
      const isManager = currentUser.role === 'leader' || currentUser.role === 'admin';
      const [usersRes, tasksRes, assignRes] = await Promise.all([
        supabase.from('users').select('id, name, role'),
        supabase
          .from('tasks')
          .select('*')
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
        supabase.from('task_assignments').select('*')
      ]);

      const users = unwrap(usersRes, 'Failed to fetch users.');
      const tasks = unwrap(tasksRes, 'Failed to fetch tasks.');
      const assignments = unwrap(assignRes, 'Failed to fetch assignments.');

      const userMap = new Map(users.map((u) => [Number(u.id), u]));
      const taskMap = new Map(tasks.map((t) => [Number(t.id), t]));
      const assignmentsByTask = new Map();

      for (const a of assignments) {
        const tid = Number(a.task_id);
        if (!assignmentsByTask.has(tid)) assignmentsByTask.set(tid, []);
        assignmentsByTask.get(tid).push(a);
      }

      const myRaw = assignments
        .filter((a) => Number(a.user_id) === Number(currentUser.id))
        .map((a) => {
          const task = taskMap.get(Number(a.task_id));
          if (!task) return null;
          const creator = userMap.get(Number(task.created_by));
          return {
            assignment_id: Number(a.id),
            task_id: Number(a.task_id),
            user_id: Number(a.user_id),
            status: a.status,
            progress_note: a.progress_note || '',
            completed_at: a.completed_at,
            updated_at: a.updated_at,
            phase: task.phase || 'General',
            technology: task.technology || 'General',
            title: task.title,
            description: task.description || '',
            assignment_type: task.assignment_type,
            priority: task.priority,
            due_date: task.due_date,
            created_at: task.created_at,
            created_by_name: creator?.name || 'Unknown',
            created_by_role: creator?.role || 'leader'
          };
        })
        .filter(Boolean);

      const myAssignments = sortAssignments(myRaw);
      const myTaskIds = new Set(myRaw.map((a) => Number(a.task_id)));

      const visibleTasks = isManager
        ? tasks
        : tasks.filter(
            (t) => t.assignment_type === 'general' || myTaskIds.has(Number(t.id))
          );

      const teamTasks = visibleTasks.map((task) => {
        const creator = userMap.get(Number(task.created_by));
        const rawAssignees = (assignmentsByTask.get(Number(task.id)) || [])
          .map((a) => {
            const member = userMap.get(Number(a.user_id));
            return {
              assignment_id: Number(a.id),
              user_id: Number(a.user_id),
              user_name: member?.name || 'Unknown',
              user_role: member?.role || 'member',
              status: a.status,
              progress_note: a.progress_note || '',
              completed_at: a.completed_at,
              updated_at: a.updated_at
            };
          })
          .sort((a, b) =>
            a.user_name.localeCompare(b.user_name, undefined, { sensitivity: 'base' })
          );

        const total = rawAssignees.length;
        const completed = rawAssignees.filter((a) => a.status === 'completed').length;

        return {
          ...task,
          phase: task.phase || 'General',
          technology: task.technology || 'General',
          id: Number(task.id),
          created_by: Number(task.created_by),
          created_by_name: creator?.name || 'Unknown',
          created_by_role: creator?.role || 'leader',
          total_assignees: total,
          completed_assignees: completed,
          completion_rate: total > 0 ? Math.round((completed / total) * 100) : 0,
          assignees: isManager
            ? rawAssignees
            : rawAssignees.map((a) => ({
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
        const query = includeLeaders
          ? supabase.from('users').select('id')
          : supabase.from('users').select('id').eq('role', 'member');
        const rows = unwrap(await query, 'Failed to fetch target members.');
        targetUserIds = rows.map((r) => Number(r.id));
        if (targetUserIds.length === 0) {
          const fallbackRows = unwrap(
            await supabase.from('users').select('id'),
            'Failed to fetch fallback users.'
          );
          targetUserIds = fallbackRows.map((r) => Number(r.id));
        }
      } else {
        const uniqueIds = [
          ...new Set(assigneeIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))
        ];
        if (uniqueIds.length === 0) {
          throw httpError(400, 'Select at least one team member for an individual assignment.');
        }
        const validUsers = unwrap(
          await supabase.from('users').select('id').in('id', uniqueIds),
          'Failed to validate assignees.'
        );
        if (validUsers.length !== uniqueIds.length) {
          throw httpError(400, 'One or more selected assignees do not exist.');
        }
        targetUserIds = uniqueIds;
      }

      const taskPayloads = normalized.topics.map((topic) => ({
        phase: normalized.phase,
        technology: normalized.technology,
        title: topic.title,
        description: topic.description,
        assignment_type: assignmentType,
        priority,
        due_date: dueDate,
        created_by: createdBy
      }));

      const tasks = unwrap(
        await supabase.from('tasks').insert(taskPayloads).select('*'),
        'Failed to create topics.'
      );

      if (targetUserIds.length > 0 && tasks.length > 0) {
        const assignmentRows = [];
        for (const t of tasks) {
          for (const uid of targetUserIds) {
            assignmentRows.push({
              task_id: t.id,
              user_id: uid,
              status: 'pending'
            });
          }
        }
        unwrap(
          await supabase.from('task_assignments').insert(assignmentRows),
          'Failed to create task assignments.'
        );
      }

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
      const existing = unwrap(
        await supabase.from('tasks').select('*').eq('id', taskId).maybeSingle(),
        'Failed to load task.'
      );
      if (!existing) throw httpError(404, 'Task not found.');

      const payload = {
        phase: updates.phase ?? existing.phase ?? 'General',
        technology: updates.technology ?? existing.technology,
        title: updates.title ?? existing.title,
        description: updates.description ?? existing.description,
        priority: updates.priority ?? existing.priority,
        due_date: updates.dueDate === undefined ? existing.due_date : updates.dueDate
      };

      return unwrap(
        await supabase.from('tasks').update(payload).eq('id', taskId).select('*').single(),
        'Failed to update task.'
      );
    },

    async deleteTask(taskId) {
      const existing = unwrap(
        await supabase.from('tasks').select('id').eq('id', taskId).maybeSingle(),
        'Failed to find task.'
      );
      if (!existing) throw httpError(404, 'Task not found.');
      unwrap(
        await supabase.from('tasks').delete().eq('id', taskId),
        'Failed to delete task.'
      );
    },

    async getAssignmentById(assignmentId) {
      return unwrap(
        await supabase
          .from('task_assignments')
          .select('*')
          .eq('id', assignmentId)
          .maybeSingle(),
        'Failed to fetch assignment.'
      );
    },

    async updateAssignment(assignmentId, { status, progressNote, completedAt }) {
      return unwrap(
        await supabase
          .from('task_assignments')
          .update({
            status,
            progress_note: progressNote,
            completed_at: completedAt,
            updated_at: new Date().toISOString()
          })
          .eq('id', assignmentId)
          .select('*')
          .single(),
        'Failed to update assignment.'
      );
    }
  };
}
