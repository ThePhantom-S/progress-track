import fs from 'node:fs';
import { getDbPath, initSchema, openDatabase } from '../src/db.js';

function main() {
  const args = new Set(process.argv.slice(2));
  const shouldReset = args.has('--reset');
  const dbPath = getDbPath();

  if (shouldReset && dbPath !== ':memory:') {
    for (const suffix of ['', '-wal', '-shm']) {
      const target = `${dbPath}${suffix}`;
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
    console.log(`Removed existing database at ${dbPath}`);
  }

  const db = openDatabase(dbPath);
  try {
    initSchema(db);
    const counts = {
      users: db.prepare('SELECT COUNT(*) AS c FROM users').get().c,
      tasks: db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c,
      assignments: db.prepare('SELECT COUNT(*) AS c FROM task_assignments').get().c
    };
    console.log(`Database schema ready at ${dbPath}`);
    console.log(
      `Current rows: ${counts.users} users, ${counts.tasks} tasks, ${counts.assignments} assignments.`
    );
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
