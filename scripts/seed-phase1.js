import { createStoreFromEnv } from '../src/store/index.js';

const PHASE_1 = 'Phase 1';

const PHASE_1_BATCHES = [
  {
    phase: PHASE_1,
    technology: 'Python',
    topics: [
      { title: 'Fundamentals', description: 'Variables, data types, operators' },
      { title: 'Control flow', description: 'Conditions, loops' },
      { title: 'Functions', description: 'Arguments, return values, scope' },
      { title: 'Data structures', description: 'Lists, tuples, sets, dictionaries' },
      { title: 'OOP', description: 'Classes, objects, inheritance, composition', aliases: ['Classes'] },
      { title: 'Error handling', description: 'Exceptions, custom exceptions', aliases: ['exceptions'] },
      { title: 'Files', description: 'File I/O, JSON, CSV', aliases: ['File Handling'] },
      { title: 'Modules', description: 'Imports, packages, project structure' },
      { title: 'Advanced basics', description: 'Comprehensions, iterators, generators', aliases: ['Comprehensions'] },
      { title: 'Type systems', description: 'Type hints, mypy/pyright basics', aliases: ['Type hints'] },
      { title: 'Environment', description: 'uv, virtual environments', aliases: ['Virtual envs'] },
      { title: 'Testing', description: 'pytest, fixtures, mocking' },
      { title: 'Debugging', description: 'pdb, logging, stack traces' }
    ]
  },
  {
    phase: PHASE_1,
    technology: 'C++ and DSA',
    topics: [
      { title: 'Complexity', description: 'Big O, time and space complexity' },
      { title: 'Arrays', description: 'Prefix sums, sliding windows (Target: 10–15 quality problems/week)' },
      { title: 'Strings', description: 'Manipulation, pattern matching (Target: 10–15 quality problems/week)' },
      { title: 'Hashing', description: 'Hash maps, hash sets (Target: 10–15 quality problems/week)' },
      { title: 'Two pointers', description: 'Opposite and fast/slow pointers (Target: 10–15 quality problems/week)' },
      { title: 'Linked lists', description: 'Reversal, cycle detection (Target: 10–15 quality problems/week)' },
      { title: 'Stacks', description: 'Monotonic stacks (Target: 10–15 quality problems/week)' },
      { title: 'Queues', description: 'Deques, priority queues (Target: 10–15 quality problems/week)' },
      { title: 'Trees', description: 'Traversals, BST, heaps (Target: 10–15 quality problems/week)' },
      { title: 'Graphs', description: 'BFS, DFS, shortest paths (Target: 10–15 quality problems/week)' },
      { title: 'Algorithms', description: 'Sorting, binary search, recursion (Target: 10–15 quality problems/week)' },
      { title: 'DP', description: 'Fundamentals and common patterns (Target: 10–15 quality problems/week)' }
    ]
  },
  {
    phase: PHASE_1,
    technology: 'Linux',
    topics: [
      { title: 'Filesystem hierarchy', description: 'Navigating the Linux filesystem', aliases: ['navigating'] },
      { title: 'File permissions and ownership', description: 'chmod, chown, and access modes', aliases: ['permissions'] },
      { title: 'Users and groups', description: 'Managing Linux users, groups, and memberships' },
      { title: 'Processes and signals', description: 'Process lifecycle, ps, kill, and signals', aliases: ['processes'] },
      { title: 'CPU and memory monitoring', description: 'Monitoring CPU usage, load, and RAM' },
      { title: 'Disk management', description: 'Inspecting filesystems, partitions, and disk usage' },
      { title: 'Pipes and redirection', description: 'stdin, stdout, stderr, pipes, and redirection' },
      { title: 'grep, sed, awk, find', description: 'Searching, filtering, and transforming text and files' },
      { title: 'Bash scripting and exit codes', description: 'Writing shell scripts and handling exit codes', aliases: ['bash scripting'] },
      { title: 'Environment variables', description: 'Shell variables, PATH, export, and profiles' },
      { title: 'SSH and networking commands', description: 'SSH, DNS, ports, and network diagnostics', aliases: ['networking'] },
      { title: 'systemd and journald', description: 'Managing services and reading system logs', aliases: ['journald/logs'] },
      { title: 'Cron and scheduled tasks', description: 'Automating recurring jobs with cron' },
      { title: 'Git and GitHub workflows', description: 'Branching, pull requests, and collaboration workflows' }
    ]
  },
  {
    phase: PHASE_1,
    technology: 'Projects-1',
    topics: [
      {
        title: 'Project 1: System Resource Monitor',
        description:
          'Python + Bash + Linux /proc — CPU, RAM and disk monitoring; process monitoring; threshold-based alerts; structured logging.'
      },
      {
        title: 'Project 2: System Health Analyzer',
        description:
          'Python + Bash + JSON — Collect system metrics; analyze health; generate reports; handle failures gracefully.'
      },
      {
        title: 'Project 3: CLI Log Analyzer',
        description:
          'Python + Regex + Linux — Parse application logs; identify errors and warnings; aggregate event statistics; filter by time and severity.'
      }
    ]
  }
];

async function main() {
  const store = createStoreFromEnv();
  try {
    const team = await store.listTeamWithProgress();
    const creator = team.members.find((m) => m.role === 'admin' || m.role === 'leader');
    if (!creator) {
      console.error(
        'No leader or admin account found. Complete initial workspace setup first, then re-run.'
      );
      process.exitCode = 1;
      return;
    }

    const { teamTasks } = await store.listTasksForUser(creator);
    const existingKeys = new Set(
      teamTasks.map(
        (t) => `${(t.technology || '').trim().toLowerCase()}::${(t.title || '').trim().toLowerCase()}`
      )
    );

    let totalAdded = 0;
    for (const batch of PHASE_1_BATCHES) {
      const techKey = batch.technology.toLowerCase();
      const toCreate = batch.topics
        .filter((topic) => {
          const names = [topic.title, ...(topic.aliases || [])];
          return !names.some((name) => existingKeys.has(`${techKey}::${name.toLowerCase()}`));
        })
        .map(({ title, description }) => ({ title, description }));

      if (toCreate.length === 0) {
        console.log(`Up to date: ${batch.phase} -> ${batch.technology}`);
        continue;
      }

      const res = await store.createTask({
        phase: batch.phase,
        technology: batch.technology,
        topics: toCreate,
        assignmentType: 'general',
        priority: 'medium',
        dueDate: null,
        createdBy: creator.id
      });
      totalAdded += res.createdCount;
      console.log(
        `Seeded ${res.createdCount} topic(s) under ${batch.phase} -> ${batch.technology} (${res.assignedCount} assignees).`
      );
    }

    console.log(`Phase 1 seed complete (${store.kind}). Newly added tasks: ${totalAdded}`);
  } finally {
    await store.close();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err.message || err);
  process.exit(1);
});
