import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { PROJECT_ROOT } from '../src/db.js';
import { loadEnvIfPresent } from '../src/store/index.js';

const { Pool } = pg;

async function main() {
  loadEnvIfPresent();
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error('Missing DATABASE_URL in .env.');
    console.error('Copy your Supabase Session Pooler URI into DATABASE_URL in .env and re-run.');
    process.exit(1);
  }

  const useSsl =
    process.env.PGSSLMODE !== 'disable' &&
    !databaseUrl.includes('localhost') &&
    !databaseUrl.includes('127.0.0.1');

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 10_000
  });

  try {
    const schemaPath = path.join(PROJECT_ROOT, 'supabase', 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(schemaSql);

    const counts = {};
    for (const table of ['users', 'tasks', 'task_assignments']) {
      const res = await pool.query(`SELECT COUNT(*)::int AS c FROM ${table}`);
      counts[table] = res.rows[0].c;
    }

    console.log('Verified and initialized PostgreSQL / Supabase schema.');
    console.log(
      `Current rows: ${counts.users} users, ${counts.tasks} tasks, ${counts.task_assignments} assignments.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('PostgreSQL setup failed:', err.message || err);
  process.exit(1);
});
