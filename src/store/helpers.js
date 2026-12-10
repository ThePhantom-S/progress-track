export const STATUS_ORDER = {
  in_progress: 0,
  pending: 1,
  completed: 2
};

export const ROLE_ORDER = {
  leader: 0,
  admin: 1,
  member: 2
};

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: Number(user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: user.created_at
  };
}

export function comparePhaseNames(a, b) {
  const normA = (a || 'General').trim() || 'General';
  const normB = (b || 'General').trim() || 'General';
  const aIsGeneral = normA.toLowerCase() === 'general';
  const bIsGeneral = normB.toLowerCase() === 'general';
  if (aIsGeneral !== bIsGeneral) return aIsGeneral ? 1 : -1;
  return normA.localeCompare(normB, undefined, { numeric: true, sensitivity: 'base' });
}

export function buildTeamSummaryFromData(users, assignments, tasks = []) {
  const statsByUser = new Map();
  const techByUser = new Map();
  const phaseByUser = new Map();
  const taskTechMap = new Map(
    tasks.map((t) => [Number(t.id), (t.technology || 'General').trim() || 'General'])
  );
  const taskPhaseMap = new Map(
    tasks.map((t) => [Number(t.id), (t.phase || 'General').trim() || 'General'])
  );

  for (const u of users) {
    const uid = Number(u.id);
    statsByUser.set(uid, {
      total_assigned: 0,
      completed_count: 0,
      in_progress_count: 0,
      pending_count: 0
    });
    techByUser.set(uid, new Map());
    phaseByUser.set(uid, new Map());
  }

  for (const a of assignments) {
    const uid = Number(a.user_id);
    const stat = statsByUser.get(uid);
    if (!stat) continue;
    stat.total_assigned += 1;
    if (a.status === 'completed') stat.completed_count += 1;
    else if (a.status === 'in_progress') stat.in_progress_count += 1;
    else stat.pending_count += 1;

    if (a.task_id !== undefined && taskTechMap.has(Number(a.task_id))) {
      const tech = taskTechMap.get(Number(a.task_id));
      const userTechs = techByUser.get(uid);
      if (!userTechs.has(tech)) {
        userTechs.set(tech, { technology: tech, total: 0, completed: 0 });
      }
      const entry = userTechs.get(tech);
      entry.total += 1;
      if (a.status === 'completed') entry.completed += 1;
    }

    if (a.task_id !== undefined && taskPhaseMap.has(Number(a.task_id))) {
      const phase = taskPhaseMap.get(Number(a.task_id));
      const userPhases = phaseByUser.get(uid);
      if (!userPhases.has(phase)) {
        userPhases.set(phase, { phase, total: 0, completed: 0 });
      }
      const entry = userPhases.get(phase);
      entry.total += 1;
      if (a.status === 'completed') entry.completed += 1;
    }
  }

  const members = users
    .map((u) => {
      const uid = Number(u.id);
      const stat = statsByUser.get(uid);
      const total = stat.total_assigned;
      const completed = stat.completed_count;
      const technology_progress = [...(techByUser.get(uid)?.values() || [])]
        .map((entry) => ({
          ...entry,
          completion_rate: entry.total > 0 ? Math.round((entry.completed / entry.total) * 100) : 0
        }))
        .sort((a, b) =>
          a.technology.localeCompare(b.technology, undefined, { sensitivity: 'base' })
        );
      const phase_progress = [...(phaseByUser.get(uid)?.values() || [])]
        .map((entry) => ({
          ...entry,
          completion_rate: entry.total > 0 ? Math.round((entry.completed / entry.total) * 100) : 0
        }))
        .sort((a, b) => comparePhaseNames(a.phase, b.phase));
      return {
        ...sanitizeUser(u),
        ...stat,
        completion_rate: total > 0 ? Math.round((completed / total) * 100) : 0,
        technology_progress,
        phase_progress
      };
    })
    .sort((a, b) => {
      const roleDiff = (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9);
      if (roleDiff !== 0) return roleDiff;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });

  const memberOnly = members.filter((m) => m.role === 'member');
  const totalAssignments = memberOnly.reduce((sum, m) => sum + m.total_assigned, 0);
  const totalCompleted = memberOnly.reduce((sum, m) => sum + m.completed_count, 0);

  return {
    members,
    summary: {
      member_count: memberOnly.length,
      total_assignments: totalAssignments,
      total_completed: totalCompleted,
      team_completion_rate:
        totalAssignments > 0 ? Math.round((totalCompleted / totalAssignments) * 100) : 0
    }
  };
}

export function sortAssignments(list) {
  return [...list].sort((a, b) => {
    const aTime = new Date(a.created_at || 0).getTime();
    const bTime = new Date(b.created_at || 0).getTime();
    if (aTime !== bTime) return aTime - bTime;
    return Number(a.task_id || 0) - Number(b.task_id || 0);
  });
}

export function normalizeTopicsPayload({ phase, technology, topics, title, description }) {
  const cleanPhase = typeof phase === 'string' && phase.trim() ? phase.trim() : 'General';
  const cleanTech = typeof technology === 'string' ? technology.trim() : '';
  const list =
    Array.isArray(topics) && topics.length > 0
      ? topics.map((item) =>
          typeof item === 'string'
            ? { title: item.trim(), description: '' }
            : {
                title: typeof item?.title === 'string' ? item.title.trim() : '',
                description: typeof item?.description === 'string' ? item.description.trim() : ''
              }
        )
      : [
          {
            title: typeof title === 'string' ? title.trim() : '',
            description: typeof description === 'string' ? description.trim() : ''
          }
        ];

  return { phase: cleanPhase, technology: cleanTech, topics: list };
}

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}
