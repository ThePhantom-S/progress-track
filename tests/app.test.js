import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { initSchema, openDatabase } from '../src/db.js';
import { createAppHandler } from '../src/app.js';
import { createSqliteStore } from '../src/store/sqlite-store.js';
import { createSupabaseStore } from '../src/store/supabase-store.js';

/**
 * Lightweight in-memory Supabase client test double backed by SQLite
 * so we can exercise createSupabaseStore's query shapes without network access.
 */
function createFakeSupabaseClient(sqliteDb) {
  function applyFilters(rows, filters) {
    return rows.filter((row) =>
      filters.every((f) => {
        if (f.op === 'eq') return String(row[f.col]) === String(f.val);
        if (f.op === 'in') return f.vals.map(String).includes(String(row[f.col]));
        return true;
      })
    );
  }

  return {
    from(table) {
      const q = {
        action: 'select',
        cols: '*',
        payload: null,
        filters: [],
        orders: [],
        limitCount: null,
        singleMode: null,
        upsertOpts: null
      };

      const builder = {
        select(cols = '*') {
          if (q.action === 'select') q.cols = cols;
          return builder;
        },
        insert(payload) {
          q.action = 'insert';
          q.payload = payload;
          return builder;
        },
        update(payload) {
          q.action = 'update';
          q.payload = payload;
          return builder;
        },
        upsert(payload, opts = {}) {
          q.action = 'upsert';
          q.payload = payload;
          q.upsertOpts = opts;
          return builder;
        },
        delete() {
          q.action = 'delete';
          return builder;
        },
        eq(col, val) {
          q.filters.push({ op: 'eq', col, val });
          return builder;
        },
        in(col, vals) {
          q.filters.push({ op: 'in', col, vals });
          return builder;
        },
        order(col, { ascending = true } = {}) {
          q.orders.push({ col, ascending });
          return builder;
        },
        limit(n) {
          q.limitCount = n;
          return builder;
        },
        single() {
          q.singleMode = 'single';
          return builder;
        },
        maybeSingle() {
          q.singleMode = 'maybeSingle';
          return builder;
        },
        then(resolve, reject) {
          try {
            const result = execute();
            resolve(result);
          } catch (err) {
            if (reject) reject(err);
            else resolve({ data: null, error: err });
          }
        }
      };

      function execute() {
        if (q.action === 'select') {
          let rows = sqliteDb.prepare(`SELECT * FROM ${table}`).all();
          rows = applyFilters(rows, q.filters);
          for (const ord of [...q.orders].reverse()) {
            rows.sort((a, b) => {
              if (a[ord.col] === b[ord.col]) return 0;
              const cmp = a[ord.col] < b[ord.col] ? -1 : 1;
              return ord.ascending ? cmp : -cmp;
            });
          }
          if (q.limitCount !== null) {
            rows = rows.slice(0, q.limitCount);
          }
          if (q.singleMode === 'maybeSingle') {
            return { data: rows[0] || null, error: null };
          }
          if (q.singleMode === 'single') {
            return rows[0]
              ? { data: rows[0], error: null }
              : { data: null, error: { message: 'No rows' } };
          }
          return { data: rows, error: null };
        }

        if (q.action === 'insert' || q.action === 'upsert') {
          const items = Array.isArray(q.payload) ? q.payload : [q.payload];
          const inserted = [];
          for (const item of items) {
            const keys = Object.keys(item);
            const placeholders = keys.map(() => '?').join(', ');
            const verb =
              q.action === 'upsert' && q.upsertOpts?.ignoreDuplicates
                ? 'INSERT OR IGNORE'
                : 'INSERT';
            const res = sqliteDb
              .prepare(`${verb} INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`)
              .run(...keys.map((k) => item[k] ?? null));
            if (res.changes > 0) {
              const row = item.id
                ? sqliteDb.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(item.id)
                : sqliteDb
                    .prepare(`SELECT * FROM ${table} WHERE id = ?`)
                    .get(res.lastInsertRowid);
              inserted.push(row);
            }
          }
          if (q.singleMode === 'single') {
            return { data: inserted[0], error: null };
          }
          return { data: inserted, error: null };
        }

        if (q.action === 'update') {
          const rows = applyFilters(
            sqliteDb.prepare(`SELECT * FROM ${table}`).all(),
            q.filters
          );
          const keys = Object.keys(q.payload);
          const setClause = keys.map((k) => `${k} = ?`).join(', ');
          const updated = [];
          for (const row of rows) {
            sqliteDb
              .prepare(`UPDATE ${table} SET ${setClause} WHERE id = ?`)
              .run(...keys.map((k) => q.payload[k]), row.id);
            updated.push(
              sqliteDb.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(row.id)
            );
          }
          if (q.singleMode === 'single') {
            return { data: updated[0], error: null };
          }
          return { data: updated, error: null };
        }

        if (q.action === 'delete') {
          const rows = applyFilters(
            sqliteDb.prepare(`SELECT * FROM ${table}`).all(),
            q.filters
          );
          for (const row of rows) {
            sqliteDb.prepare(`DELETE FROM ${table} WHERE id = ?`).run(row.id);
          }
          return { data: rows, error: null };
        }

        return { data: null, error: null };
      }

      return builder;
    }
  };
}

async function startTestServer(mode = 'sqlite') {
  const db = openDatabase(':memory:');
  initSchema(db);

  const store =
    mode === 'supabase'
      ? createSupabaseStore({ client: createFakeSupabaseClient(db) })
      : createSqliteStore(db);

  const server = http.createServer(createAppHandler(store, { rateLimitMax: 200 }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    db,
    store,
    baseUrl,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          db.close();
          resolve();
        });
      })
  };
}

async function request(baseUrl, path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  if (cookie) {
    reqHeaders.Cookie = cookie;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  const setCookie = res.headers.get('set-cookie');
  return { status: res.status, headers: res.headers, data, setCookie };
}

async function loginAs(baseUrl, email, password) {
  const res = await request(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { email, password }
  });
  assert.equal(res.status, 200);
  assert.ok(res.setCookie);
  return { user: res.data.user, cookie: res.setCookie.split(';')[0] };
}

for (const mode of ['sqlite', 'supabase']) {
  describe(`Team Progress Tracker Production API (${mode} store)`, () => {
    let ctx;
    let leaderCookie;
    let adminCookie;
    let memberOne;
    let memberTwo;

    before(async () => {
      ctx = await startTestServer(mode);
    });

    after(async () => {
      await ctx.close();
    });

    it('exposes security headers and supports one-time initial leader setup', async () => {
      const statusBefore = await request(ctx.baseUrl, '/api/auth/setup-status');
      assert.equal(statusBefore.status, 200);
      assert.equal(statusBefore.data.needsSetup, true);
      assert.equal(statusBefore.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(statusBefore.headers.get('x-frame-options'), 'DENY');
      assert.ok(statusBefore.headers.get('content-security-policy'));

      // Registration is blocked before initial leader exists
      const earlyReg = await request(ctx.baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Early Member',
          email: 'early@example.test',
          password: 'password123'
        }
      });
      assert.equal(earlyReg.status, 400);

      // Initial setup creates the first leader
      const setupRes = await request(ctx.baseUrl, '/api/auth/setup', {
        method: 'POST',
        body: {
          name: 'Lead Mentor',
          email: 'lead@example.test',
          password: 'strong-password-1',
          role: 'leader'
        }
      });
      assert.equal(setupRes.status, 201);
      assert.equal(setupRes.data.user.role, 'leader');
      leaderCookie = setupRes.setCookie.split(';')[0];

      // Subsequent setup calls are permanently rejected
      const secondSetup = await request(ctx.baseUrl, '/api/auth/setup', {
        method: 'POST',
        body: {
          name: 'Second Lead',
          email: 'second@example.test',
          password: 'strong-password-2',
          role: 'admin'
        }
      });
      assert.equal(secondSetup.status, 403);

      const statusAfter = await request(ctx.baseUrl, '/api/auth/setup-status');
      assert.equal(statusAfter.data.needsSetup, false);
    });

    it('blocks cross-origin mutations and enforces authentication', async () => {
      const unauth = await request(ctx.baseUrl, '/api/tasks');
      assert.equal(unauth.status, 401);

      const csrfRes = await request(ctx.baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: leaderCookie,
        headers: { Origin: 'https://evil.example.com' },
        body: {
          title: 'Blocked Cross Origin',
          assignmentType: 'general',
          priority: 'low'
        }
      });
      assert.equal(csrfRes.status, 403);
    });

    it('allows leader to create admin/members and forbids members from assigning tasks', async () => {
      const adminRes = await request(ctx.baseUrl, '/api/team', {
        method: 'POST',
        cookie: leaderCookie,
        body: {
          name: 'Ops Admin',
          email: 'admin@example.test',
          password: 'admin-password-1',
          role: 'admin'
        }
      });
      assert.equal(adminRes.status, 201);
      adminCookie = (await loginAs(ctx.baseUrl, 'admin@example.test', 'admin-password-1')).cookie;

      const m1Res = await request(ctx.baseUrl, '/api/team', {
        method: 'POST',
        cookie: leaderCookie,
        body: {
          name: 'Member One',
          email: 'm1@example.test',
          password: 'member-password-1',
          role: 'member'
        }
      });
      assert.equal(m1Res.status, 201);
      memberOne = {
        ...m1Res.data.member,
        cookie: (await loginAs(ctx.baseUrl, 'm1@example.test', 'member-password-1')).cookie
      };

      const m2Reg = await request(ctx.baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Member Two',
          email: 'm2@example.test',
          password: 'member-password-2'
        }
      });
      assert.equal(m2Reg.status, 201);
      assert.equal(m2Reg.data.user.role, 'member');
      memberTwo = {
        ...m2Reg.data.user,
        cookie: m2Reg.setCookie.split(';')[0]
      };

      const forbiddenAssign = await request(ctx.baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: memberOne.cookie,
        body: {
          title: 'Unauthorized Task',
          assignmentType: 'general',
          priority: 'high'
        }
      });
      assert.equal(forbiddenAssign.status, 403);

      const forbiddenAddMember = await request(ctx.baseUrl, '/api/team', {
        method: 'POST',
        cookie: memberOne.cookie,
        body: {
          name: 'Another User',
          email: 'x@example.test',
          password: 'password123',
          role: 'admin'
        }
      });
      assert.equal(forbiddenAddMember.status, 403);
    });

    it('supports technology and multi-topic assignments, editing, deletion, and check/uncheck coverage tracking', async () => {
      // Missing technology or topics is rejected
      const missingTechRes = await request(ctx.baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: leaderCookie,
        body: {
          title: 'Two Sum',
          assignmentType: 'general',
          priority: 'high'
        }
      });
      assert.equal(missingTechRes.status, 400);

      const emptyTopicsRes = await request(ctx.baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: leaderCookie,
        body: {
          technology: 'DSA',
          topics: [],
          assignmentType: 'general',
          priority: 'high'
        }
      });
      assert.equal(emptyTopicsRes.status, 400);

      // Leader assigns multiple topics under a technology and phase to everyone
      const generalRes = await request(ctx.baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: leaderCookie,
        body: {
          phase: 'Phase 1',
          technology: 'DSA - Arrays',
          topics: [
            { title: 'Two Sum & Hashing', description: 'Practice hash map lookup.' },
            { title: 'Sliding Window Maximum', description: 'Use monotonic deque.' }
          ],
          assignmentType: 'general',
          priority: 'high',
          dueDate: '2026-12-20'
        }
      });
      assert.equal(generalRes.status, 201);
      assert.equal(generalRes.data.phase, 'Phase 1');
      assert.equal(generalRes.data.technology, 'DSA - Arrays');
      assert.equal(generalRes.data.createdCount, 2);
      assert.equal(generalRes.data.assignedCount, 2);

      // Admin assigns an individual topic under another technology to Member One only
      const indivRes = await request(ctx.baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          technology: 'PostgreSQL',
          topics: [{ title: 'B-Tree Indexes', description: 'Verify schema indexes.' }],
          assignmentType: 'individual',
          priority: 'medium',
          assigneeIds: [memberOne.id]
        }
      });
      assert.equal(indivRes.status, 201);
      assert.equal(indivRes.data.createdCount, 1);
      assert.equal(indivRes.data.assignedCount, 1);

      // Admin edits the topic's phase, technology, and title
      const editRes = await request(ctx.baseUrl, `/api/tasks/${indivRes.data.task.id}`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: {
          phase: 'Phase 2',
          technology: 'PostgreSQL Internals',
          title: 'Composite & Partial Indexes',
          priority: 'high'
        }
      });
      assert.equal(editRes.status, 200);
      assert.equal(editRes.data.task.phase, 'Phase 2');
      assert.equal(editRes.data.task.technology, 'PostgreSQL Internals');
      assert.equal(editRes.data.task.title, 'Composite & Partial Indexes');

      // Member One sees 3 topics (2 general + 1 individual); Member Two sees 2 general topics
      const m1Tasks = await request(ctx.baseUrl, '/api/tasks', { cookie: memberOne.cookie });
      assert.equal(m1Tasks.data.myAssignments.length, 3);
      const m2Tasks = await request(ctx.baseUrl, '/api/tasks', { cookie: memberTwo.cookie });
      assert.equal(m2Tasks.data.myAssignments.length, 2);

      const m1Indiv = m1Tasks.data.myAssignments.find(
        (a) => a.title === 'Composite & Partial Indexes'
      );
      assert.ok(m1Indiv);
      assert.equal(m1Indiv.phase, 'Phase 2');
      assert.equal(m1Indiv.technology, 'PostgreSQL Internals');

      // Member Two cannot update Member One's assignment
      const crossUpdate = await request(
        ctx.baseUrl,
        `/api/assignments/${m1Indiv.assignment_id}`,
        {
          method: 'PATCH',
          cookie: memberTwo.cookie,
          body: { status: 'completed' }
        }
      );
      assert.equal(crossUpdate.status, 403);

      // Member One checks the box (covered) with a study note, then unchecks it
      const completeRes = await request(
        ctx.baseUrl,
        `/api/assignments/${m1Indiv.assignment_id}`,
        {
          method: 'PATCH',
          cookie: memberOne.cookie,
          body: { status: 'completed', progressNote: 'Reviewed EXPLAIN ANALYZE.' }
        }
      );
      assert.equal(completeRes.status, 200);
      assert.equal(completeRes.data.assignment.status, 'completed');
      assert.ok(completeRes.data.assignment.completed_at);

      // Verify /api/team includes per-technology coverage breakdown
      const teamRes = await request(ctx.baseUrl, '/api/team', { cookie: leaderCookie });
      assert.equal(teamRes.status, 200);
      const m1TeamCard = teamRes.data.members.find((m) => m.id === memberOne.id);
      assert.ok(m1TeamCard);
      const pgTech = m1TeamCard.technology_progress.find(
        (tp) => tp.technology === 'PostgreSQL Internals'
      );
      assert.equal(pgTech.completed, 1);
      assert.equal(pgTech.total, 1);
      assert.equal(pgTech.completion_rate, 100);
      const p2Progress = m1TeamCard.phase_progress.find((pp) => pp.phase === 'Phase 2');
      assert.equal(p2Progress.completed, 1);
      assert.equal(p2Progress.total, 1);

      // Member One unchecks the topic box
      const uncheckRes = await request(
        ctx.baseUrl,
        `/api/assignments/${m1Indiv.assignment_id}`,
        {
          method: 'PATCH',
          cookie: memberOne.cookie,
          body: { status: 'pending' }
        }
      );
      assert.equal(uncheckRes.status, 200);
      assert.equal(uncheckRes.data.assignment.status, 'pending');
      assert.equal(uncheckRes.data.assignment.completed_at, null);

      // Newly registered Member Three automatically gets existing general topics
      const m3Reg = await request(ctx.baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Member Three',
          email: 'm3@example.test',
          password: 'member-password-3'
        }
      });
      assert.equal(m3Reg.status, 201);
      const m3Tasks = await request(ctx.baseUrl, '/api/tasks', {
        cookie: m3Reg.setCookie.split(';')[0]
      });
      assert.ok(
        m3Tasks.data.myAssignments.some(
          (a) => a.technology === 'DSA - Arrays' && a.title === 'Two Sum & Hashing'
        )
      );

      // Leader deletes the individual topic
      const delRes = await request(ctx.baseUrl, `/api/tasks/${indivRes.data.task.id}`, {
        method: 'DELETE',
        cookie: leaderCookie
      });
      assert.equal(delRes.status, 200);
    });
  });
}
