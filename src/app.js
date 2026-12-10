import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  createSession,
  deleteSession,
  getSessionUser,
  hashPassword,
  isLeaderOrAdmin,
  verifyPassword
} from './auth.js';
import { sanitizeUser } from './store/helpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'self'"
};

const VALID_ROLES = new Set(['leader', 'admin', 'member']);
const VALID_INITIAL_ROLES = new Set(['leader', 'admin']);
const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);
const VALID_ASSIGNMENT_TYPES = new Set(['individual', 'general']);
const VALID_STATUSES = new Set(['pending', 'in_progress', 'completed']);

function sendJson(res, status, data, extraHeaders = {}) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(payload);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    const maxBytes = 256 * 1024;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('Request body too large.'), { status: 413 }));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(Object.assign(new Error('JSON body must be an object.'), { status: 400 }));
          return;
        }
        resolve(parsed);
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload.'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

function validateUserFields({ name, email, password }) {
  if (!name || name.length < 2 || name.length > 100) {
    return 'Full name must be between 2 and 100 characters.';
  }
  if (!isValidEmail(email)) {
    return 'Please provide a valid email address.';
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  return null;
}

function isSameOriginMutation(req) {
  const method = req.method || 'GET';
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === req.headers.host;
  } catch {
    return false;
  }
}

function createRateLimiter({ maxAttempts = 30, windowMs = 15 * 60 * 1000 } = {}) {
  const hits = new Map();

  return function checkLimit(req) {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : null) ||
      req.socket?.remoteAddress ||
      'unknown';

    const now = Date.now();
    const record = hits.get(ip);
    if (!record || record.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      if (hits.size > 5000) {
        for (const [k, v] of hits) {
          if (v.resetAt <= now) hits.delete(k);
        }
      }
      return { allowed: true };
    }

    record.count += 1;
    if (record.count > maxAttempts) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((record.resetAt - now) / 1000))
      };
    }
    return { allowed: true };
  };
}

function serveStatic(req, res, pathname) {
  if (pathname === '/favicon.ico') {
    res.writeHead(204, SECURITY_HEADERS);
    res.end();
    return;
  }

  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.resolve(PUBLIC_DIR, `.${safePath}`);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, SECURITY_HEADERS);
    res.end('Forbidden');
    return;
  }

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, SECURITY_HEADERS);
      res.end('Not found');
      return;
    }
  }

  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl =
    ext === '.html' || ext === '.css' || ext === '.js'
      ? 'no-cache'
      : 'public, max-age=300';
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': contentType,
    'Cache-Control': cacheControl
  });
  fs.createReadStream(filePath).pipe(res);
}

export function createAppHandler(store, options = {}) {
  const checkAuthRateLimit = createRateLimiter({
    maxAttempts: options.rateLimitMax ?? 30,
    windowMs: options.rateLimitWindowMs ?? 15 * 60 * 1000
  });

  return async function handleRequest(req, res) {
    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname;
    const method = req.method || 'GET';

    try {
      if (!pathname.startsWith('/api/')) {
        if (method !== 'GET' && method !== 'HEAD') {
          sendJson(res, 405, { error: 'Method not allowed.' });
          return;
        }
        serveStatic(req, res, pathname);
        return;
      }

      if (!isSameOriginMutation(req)) {
        sendJson(res, 403, { error: 'Cross-origin request blocked.' });
        return;
      }

      if (pathname === '/api/health' && method === 'GET') {
        sendJson(res, 200, { ok: true, database: store.kind });
        return;
      }

      if (pathname === '/api/auth/setup-status' && method === 'GET') {
        const hasUsers = await store.hasAnyUser();
        sendJson(res, 200, { needsSetup: !hasUsers });
        return;
      }

      if (
        (pathname === '/api/auth/login' ||
          pathname === '/api/auth/register' ||
          pathname === '/api/auth/setup') &&
        method === 'POST'
      ) {
        const limit = checkAuthRateLimit(req);
        if (!limit.allowed) {
          sendJson(
            res,
            429,
            { error: 'Too many authentication attempts. Please try again shortly.' },
            { 'Retry-After': String(limit.retryAfterSec) }
          );
          return;
        }
      }

      if (pathname === '/api/auth/setup' && method === 'POST') {
        const body = await readJsonBody(req);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const role = typeof body.role === 'string' ? body.role : 'leader';

        const validationError = validateUserFields({ name, email, password });
        if (validationError) {
          sendJson(res, 400, { error: validationError });
          return;
        }
        if (!VALID_INITIAL_ROLES.has(role)) {
          sendJson(res, 400, { error: "Initial account role must be 'leader' or 'admin'." });
          return;
        }

        const user = await store.createInitialLeader({
          name,
          email,
          passwordHash: hashPassword(password),
          role
        });
        const session = await createSession(store, user.id);
        sendJson(
          res,
          201,
          { user },
          { 'Set-Cookie': buildSessionCookie(session.id, req) }
        );
        return;
      }

      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readJsonBody(req);
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';

        if (!email || !password) {
          sendJson(res, 400, { error: 'Email and password are required.' });
          return;
        }

        const user = await store.findUserByEmail(email);
        if (!user || !verifyPassword(password, user.password_hash)) {
          sendJson(res, 401, { error: 'Invalid email or password.' });
          return;
        }

        const session = await createSession(store, user.id);
        sendJson(
          res,
          200,
          { user: sanitizeUser(user) },
          { 'Set-Cookie': buildSessionCookie(session.id, req) }
        );
        return;
      }

      if (pathname === '/api/auth/register' && method === 'POST') {
        const hasUsers = await store.hasAnyUser();
        if (!hasUsers) {
          sendJson(res, 400, {
            error: 'Workspace is not initialized yet. Complete initial leader/admin setup first.'
          });
          return;
        }

        const body = await readJsonBody(req);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';

        const validationError = validateUserFields({ name, email, password });
        if (validationError) {
          sendJson(res, 400, { error: validationError });
          return;
        }

        // Public registrations always receive the 'member' role.
        const user = await store.createUser({
          name,
          email,
          passwordHash: hashPassword(password),
          role: 'member'
        });

        const session = await createSession(store, user.id);
        sendJson(
          res,
          201,
          { user },
          { 'Set-Cookie': buildSessionCookie(session.id, req) }
        );
        return;
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        const currentUser = await getSessionUser(store, req);
        if (currentUser) {
          await deleteSession(store, currentUser.session_id);
        }
        sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildClearSessionCookie(req) });
        return;
      }

      const currentUser = await getSessionUser(store, req);
      if (!currentUser) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return;
      }

      if (pathname === '/api/auth/me' && method === 'GET') {
        sendJson(res, 200, { user: sanitizeUser(currentUser) });
        return;
      }

      if (pathname === '/api/team' && method === 'GET') {
        const team = await store.listTeamWithProgress();
        sendJson(res, 200, team);
        return;
      }

      if (pathname === '/api/team' && method === 'POST') {
        if (!isLeaderOrAdmin(currentUser)) {
          sendJson(res, 403, { error: 'Only leaders or admins can add team accounts.' });
          return;
        }

        const body = await readJsonBody(req);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const role = typeof body.role === 'string' ? body.role : 'member';

        const validationError = validateUserFields({ name, email, password });
        if (validationError) {
          sendJson(res, 400, { error: validationError });
          return;
        }
        if (!VALID_ROLES.has(role)) {
          sendJson(res, 400, { error: 'Invalid role.' });
          return;
        }

        const member = await store.createUser({
          name,
          email,
          passwordHash: hashPassword(password),
          role
        });
        sendJson(res, 201, { member });
        return;
      }

      const teamRoleMatch = pathname.match(/^\/api\/team\/(\d+)$/);
      if (teamRoleMatch && method === 'PATCH') {
        if (!isLeaderOrAdmin(currentUser)) {
          sendJson(res, 403, { error: 'Only leaders or admins can change user roles.' });
          return;
        }

        const targetId = Number(teamRoleMatch[1]);
        const body = await readJsonBody(req);
        const role = typeof body.role === 'string' ? body.role : '';
        if (!VALID_ROLES.has(role)) {
          sendJson(res, 400, { error: 'Invalid role specified.' });
          return;
        }

        const member = await store.updateUserRole(targetId, role);
        sendJson(res, 200, { member });
        return;
      }

      if (pathname === '/api/tasks' && method === 'GET') {
        const result = await store.listTasksForUser(currentUser);
        sendJson(res, 200, result);
        return;
      }

      if (pathname === '/api/tasks' && method === 'POST') {
        if (!isLeaderOrAdmin(currentUser)) {
          sendJson(res, 403, { error: 'Only leaders or admins can assign learning topics.' });
          return;
        }

        const body = await readJsonBody(req);
        const rawPhase = typeof body.phase === 'string' ? body.phase.trim() : '';
        const phase = rawPhase || 'General';
        const technology = typeof body.technology === 'string' ? body.technology.trim() : '';
        const assignmentType = typeof body.assignmentType === 'string' ? body.assignmentType : '';
        const priority = typeof body.priority === 'string' ? body.priority : 'medium';
        const dueDate =
          typeof body.dueDate === 'string' && body.dueDate.trim() ? body.dueDate.trim() : null;

        if (rawPhase && (rawPhase.length < 2 || rawPhase.length > 80)) {
          sendJson(res, 400, { error: 'Phase name must be between 2 and 80 characters.' });
          return;
        }
        if (!technology || technology.length < 2 || technology.length > 80) {
          sendJson(res, 400, { error: 'Technology name must be between 2 and 80 characters.' });
          return;
        }

        let rawTopics = [];
        if (Array.isArray(body.topics)) {
          rawTopics = body.topics;
        } else if (typeof body.title === 'string') {
          rawTopics = [{ title: body.title, description: body.description || '' }];
        }

        if (rawTopics.length === 0) {
          sendJson(res, 400, { error: 'Add at least one topic under this technology.' });
          return;
        }
        if (rawTopics.length > 50) {
          sendJson(res, 400, { error: 'Cannot assign more than 50 topics in a single batch.' });
          return;
        }

        const topics = [];
        for (let i = 0; i < rawTopics.length; i += 1) {
          const item = rawTopics[i];
          const tTitle =
            typeof item === 'string'
              ? item.trim()
              : typeof item?.title === 'string'
                ? item.title.trim()
                : '';
          const tDesc =
            typeof item === 'object' && item && typeof item.description === 'string'
              ? item.description.trim()
              : '';

          if (!tTitle || tTitle.length < 2 || tTitle.length > 140) {
            sendJson(res, 400, {
              error: `Topic #${i + 1} title must be between 2 and 140 characters.`
            });
            return;
          }
          if (tDesc.length > 2000) {
            sendJson(res, 400, {
              error: `Topic #${i + 1} notes cannot exceed 2000 characters.`
            });
            return;
          }
          topics.push({ title: tTitle, description: tDesc });
        }

        if (!VALID_ASSIGNMENT_TYPES.has(assignmentType)) {
          sendJson(res, 400, { error: "Assignment type must be 'individual' or 'general'." });
          return;
        }
        if (!VALID_PRIORITIES.has(priority)) {
          sendJson(res, 400, { error: "Priority must be 'low', 'medium', or 'high'." });
          return;
        }
        if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
          sendJson(res, 400, { error: 'Due date must be in YYYY-MM-DD format.' });
          return;
        }

        const created = await store.createTask({
          phase,
          technology,
          topics,
          assignmentType,
          priority,
          dueDate,
          createdBy: currentUser.id,
          includeLeaders: Boolean(body.includeLeaders),
          assigneeIds: Array.isArray(body.assigneeIds) ? body.assigneeIds : []
        });

        sendJson(res, 201, created);
        return;
      }

      const taskMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
      if (taskMatch && (method === 'PATCH' || method === 'DELETE')) {
        if (!isLeaderOrAdmin(currentUser)) {
          sendJson(res, 403, { error: 'Only leaders or admins can modify or delete topics.' });
          return;
        }

        const taskId = Number(taskMatch[1]);
        if (method === 'DELETE') {
          await store.deleteTask(taskId);
          sendJson(res, 200, { ok: true });
          return;
        }

        const body = await readJsonBody(req);
        const updates = {};
        if (typeof body.phase === 'string') {
          const rawPhase = body.phase.trim();
          if (rawPhase && (rawPhase.length < 2 || rawPhase.length > 80)) {
            sendJson(res, 400, { error: 'Phase name must be between 2 and 80 characters.' });
            return;
          }
          updates.phase = rawPhase || 'General';
        }
        if (typeof body.technology === 'string') {
          const tech = body.technology.trim();
          if (tech.length < 2 || tech.length > 80) {
            sendJson(res, 400, { error: 'Technology name must be between 2 and 80 characters.' });
            return;
          }
          updates.technology = tech;
        }
        if (typeof body.title === 'string') {
          const t = body.title.trim();
          if (t.length < 2 || t.length > 140) {
            sendJson(res, 400, { error: 'Topic title must be between 2 and 140 characters.' });
            return;
          }
          updates.title = t;
        }
        if (typeof body.description === 'string') {
          const d = body.description.trim();
          if (d.length > 2000) {
            sendJson(res, 400, { error: 'Description cannot exceed 2000 characters.' });
            return;
          }
          updates.description = d;
        }
        if (typeof body.priority === 'string') {
          if (!VALID_PRIORITIES.has(body.priority)) {
            sendJson(res, 400, { error: "Priority must be 'low', 'medium', or 'high'." });
            return;
          }
          updates.priority = body.priority;
        }
        if (body.dueDate === null || body.dueDate === '') {
          updates.dueDate = null;
        } else if (typeof body.dueDate === 'string') {
          const due = body.dueDate.trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) {
            sendJson(res, 400, { error: 'Due date must be in YYYY-MM-DD format.' });
            return;
          }
          updates.dueDate = due;
        }

        const task = await store.updateTask(taskId, updates);
        sendJson(res, 200, { task });
        return;
      }

      const assignmentMatch = pathname.match(/^\/api\/assignments\/(\d+)$/);
      if (assignmentMatch && method === 'PATCH') {
        const assignmentId = Number(assignmentMatch[1]);
        const assignment = await store.getAssignmentById(assignmentId);

        if (!assignment) {
          sendJson(res, 404, { error: 'Task assignment not found.' });
          return;
        }

        if (Number(assignment.user_id) !== Number(currentUser.id) && !isLeaderOrAdmin(currentUser)) {
          sendJson(res, 403, { error: 'You can only update your own assigned tasks.' });
          return;
        }

        const body = await readJsonBody(req);
        const nextStatus =
          typeof body.status === 'string' ? body.status : assignment.status;
        if (!VALID_STATUSES.has(nextStatus)) {
          sendJson(res, 400, { error: "Status must be 'pending', 'in_progress', or 'completed'." });
          return;
        }

        const nextNote =
          typeof body.progressNote === 'string'
            ? body.progressNote.trim()
            : assignment.progress_note || '';

        if (nextNote.length > 1000) {
          sendJson(res, 400, { error: 'Progress note cannot exceed 1000 characters.' });
          return;
        }

        let completedAt = assignment.completed_at;
        if (nextStatus === 'completed') {
          completedAt =
            assignment.status === 'completed' && assignment.completed_at
              ? assignment.completed_at
              : new Date().toISOString();
        } else {
          completedAt = null;
        }

        const updated = await store.updateAssignment(assignmentId, {
          status: nextStatus,
          progressNote: nextNote,
          completedAt
        });
        sendJson(res, 200, { assignment: updated });
        return;
      }

      sendJson(res, 404, { error: 'API endpoint not found.' });
    } catch (err) {
      const msg = String(err?.message || '');
      const code = err?.code || err?.cause?.code || '';
      const isNetworkDbError =
        msg.includes('fetch failed') ||
        ['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ENETUNREACH'].includes(code);

      if (isNetworkDbError) {
        console.error(`Database connection error (${store.kind}):`, msg, code);
        sendJson(res, 503, {
          error: `Unable to reach the ${store.kind} database (${code || msg}). Check your network or database configuration.`
        });
        return;
      }

      const status = err.status || 500;
      const message = status >= 500 ? 'Internal server error.' : err.message;
      if (status >= 500) {
        console.error(err);
      }
      sendJson(res, status, { error: message });
    }
  };
}
