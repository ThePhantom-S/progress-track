import { createClient } from '@supabase/supabase-js';
import { loadEnvIfPresent } from '../src/store/index.js';

async function main() {
  loadEnvIfPresent();

  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key || url.includes('your-project-ref') || key.includes('your-service-role')) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    console.error('1. Copy .env.example to .env');
    console.error('2. Fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from Supabase Dashboard -> Project Settings -> API');
    process.exit(1);
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    console.error(`Invalid SUPABASE_URL: "${url}". Expected https://<project-ref>.supabase.co`);
    process.exit(1);
  }

  const dashboardMatch = parsedUrl.pathname.match(/\/dashboard\/project\/([a-z0-9]+)/i);
  if (parsedUrl.hostname === 'supabase.com' && dashboardMatch) {
    console.error('SUPABASE_URL looks like a Supabase Dashboard URL, not the Project API URL.');
    console.error(`Replace SUPABASE_URL in .env with: https://${dashboardMatch[1]}.supabase.co`);
    process.exit(1);
  }

  if (key.startsWith('sb_publishable_')) {
    console.error('SUPABASE_SERVICE_ROLE_KEY is set to a publishable key (sb_publishable_...).');
    console.error(
      'Because Row Level Security (RLS) is enabled, the backend needs your Secret key (sb_secret_... or service_role) from Supabase Dashboard -> Project Settings -> API Keys.'
    );
    process.exit(1);
  }

  // Probe the HTTPS REST endpoint directly first so network/TLS errors are reported accurately.
  try {
    const probe = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` }
    });
    if (!probe.ok && probe.status === 401) {
      console.error('Supabase rejected SUPABASE_SERVICE_ROLE_KEY (HTTP 401 Unauthorized).');
      process.exit(1);
    }
  } catch (err) {
    const code = err?.cause?.code || err?.code || '';
    console.error(
      `Cannot reach ${parsedUrl.hostname} over HTTPS (${code || err.message}).`
    );
    console.error(
      'Your current network/ISP is resetting TLS connections to *.supabase.co (this is not a schema.sql issue).'
    );
    console.error('');
    console.error('To connect to your Supabase database from this network:');
    console.error('  1. Open Supabase Dashboard -> Connect -> Session pooler');
    console.error('  2. Copy the PostgreSQL URI and add it to .env as:');
    console.error('     DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres');
    console.error('  3. Run: npm run db:setup:postgres');
    process.exit(1);
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const counts = {};
  for (const table of ['users', 'sessions', 'tasks', 'task_assignments']) {
    const { data, error } = await supabase.from(table).select('id').limit(1);
    if (error || !Array.isArray(data)) {
      const detail = error?.message?.startsWith('<!DOCTYPE')
        ? 'Received HTML instead of Supabase API JSON (check SUPABASE_URL).'
        : error?.message || 'Unexpected response from Supabase.';
      console.error(`Table "${table}" is not ready (${detail}).`);
      console.error('Run supabase/schema.sql in your Supabase Dashboard -> SQL Editor first.');
      process.exit(1);
    }
    const countRes = await supabase.from(table).select('id', { head: true, count: 'exact' });
    counts[table] = countRes.count ?? 0;
  }

  console.log('Verified Supabase schema tables (users, sessions, tasks, task_assignments).');
  console.log(
    `Current rows: ${counts.users} users, ${counts.tasks} tasks, ${counts.task_assignments} assignments.`
  );
  if (counts.users === 0) {
    console.log('Database is empty. Start the app and create the initial Leader/Admin account in the UI.');
  }
}

main().catch((err) => {
  console.error('Supabase verification failed:', err.message || err);
  process.exit(1);
});
