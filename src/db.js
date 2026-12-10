import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PROJECT_ROOT = path.resolve(__dirname, '..');
export const DEFAULT_DB_PATH = path.join(PROJECT_ROOT, 'data', 'progress_tracker.db');
export const SCHEMA_PATH = path.join(PROJECT_ROOT, 'db', 'schema.sql');

export function getDbPath() {
  return process.env.DB_PATH || DEFAULT_DB_PATH;
}

export function openDatabase(dbPath = getDbPath()) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA busy_timeout = 5000;');
  return db;
}

export function initSchema(db) {
  const tasksTable = db
    .prepare("SELECT 1 AS exists_flag FROM sqlite_master WHERE type = 'table' AND name = 'tasks'")
    .get();
  if (tasksTable) {
    const cols = db.prepare('PRAGMA table_info(tasks)').all();
    if (!cols.some((c) => c.name === 'phase')) {
      db.exec("ALTER TABLE tasks ADD COLUMN phase TEXT NOT NULL DEFAULT 'General';");
    }
    if (!cols.some((c) => c.name === 'technology')) {
      db.exec("ALTER TABLE tasks ADD COLUMN technology TEXT NOT NULL DEFAULT 'General';");
    }
  }
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);
}

/**
 * Ensures any member user receives assignment rows for all existing general tasks.
 */
export function attachGeneralTasksToMember(db, userId) {
  const generalTasks = db
    .prepare("SELECT id FROM tasks WHERE assignment_type = 'general'")
    .all();

  if (generalTasks.length === 0) return;

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO task_assignments (task_id, user_id, status)
    VALUES (?, ?, 'pending')
  `);

  for (const task of generalTasks) {
    insertStmt.run(task.id, userId);
  }
}
