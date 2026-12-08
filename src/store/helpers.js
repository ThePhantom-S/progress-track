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

export function buildTeamSummaryFromData(users, assignments) {
  const statsByUser = new Map();
  for (const u of users) {
    statsByUser.set(Number(u.id), {
      total_assigned: 0,
      completed_count: 0,
      in_progress_count: 0,
      pending_count: 0
    });
  }

  for (const a of assignments) {
    const stat = statsByUser.get(Number(a.user_id));
    if (!stat) continue;
    stat.total_assigned += 1;
    if (a.status === 'completed') stat.completed_count += 1;
    else if (a.status === 'in_progress') stat.in_progress_count += 1;
    else stat.pending_count += 1;
  }

  const members = users
    .map((u) => {
      const stat = statsByUser.get(Number(u.id));
      const total = stat.total_assigned;
      const completed = stat.completed_count;
      return {
        ...sanitizeUser(u),
        ...stat,
        completion_rate: total > 0 ? Math.round((completed / total) * 100) : 0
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
    const statusDiff = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
    if (statusDiff !== 0) return statusDiff;
    const aDue = a.due_date || '';
    const bDue = b.due_date || '';
    if (Boolean(aDue) !== Boolean(bDue)) return aDue ? -1 : 1;
    if (aDue !== bDue) return aDue.localeCompare(bDue);
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}
