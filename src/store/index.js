import fs from 'node:fs';
import path from 'node:path';
import { getDbPath, initSchema, openDatabase, PROJECT_ROOT } from '../db.js';
import { createSqliteStore } from './sqlite-store.js';
import { createSupabaseStore } from './supabase-store.js';
import { createPostgresStore } from './postgres-store.js';

export function loadEnvIfPresent() {
  const envPath = path.join(PROJECT_ROOT, '.env');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

export function createStoreFromEnv() {
  loadEnvIfPresent();

  const backend = process.env.DB_BACKEND?.trim().toLowerCase() || 'auto';
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (backend === 'postgres' || (backend === 'auto' && databaseUrl)) {
    if (!databaseUrl) {
      throw new Error('DB_BACKEND=postgres requires DATABASE_URL to be set.');
    }
    return createPostgresStore({ connectionString: databaseUrl });
  }

  if (backend === 'supabase' || (backend === 'auto' && supabaseUrl && supabaseServiceKey)) {
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('DB_BACKEND=supabase requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    }
    return createSupabaseStore({
      url: supabaseUrl,
      serviceRoleKey: supabaseServiceKey
    });
  }

  const dbPath = getDbPath();
  const db = openDatabase(dbPath);
  initSchema(db);
  return createSqliteStore(db);
}
