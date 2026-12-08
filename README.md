# Team Progress Tracker

A production-ready, role-based team progress tracker where **Leaders / Mentors** and **Admins** assign **individual** and **general (everyone)** tasks, and **Members** track their assigned work, update statuses, add completion notes, and review their completed task log.

## Features

- **First-Run Workspace Setup**: Starts with an empty database (zero sample/hardcoded accounts). When no users exist yet, the app prompts you to create the initial **Leader / Mentor** or **Admin** account, then locks setup permanently.
- **Role-Based Access Control (Enforced on Server & UI)**:
  - **Leader / Mentor (`leader`) & Admin (`admin`)**: Create, edit, and delete individual or general (everyone) tasks, add team accounts, update member roles, and view every member's completion progress.
  - **Member (`member`)**: View assigned tasks, filter by status/type, mark tasks `Pending` / `In Progress` / `Completed`, add progress notes, and review their chronological **Completed Log**. Members receive `403 Forbidden` if attempting to assign/modify tasks or manage team roles.
- **Individual & General Work Assignments**:
  - **General**: Assigned to all current team members and automatically attached to newly registered or added members.
  - **Individual**: Assigned to one or more selected members.
- **Production Security Defaults**:
  - `scrypt` password hashing with per-user random salts and timing-safe verification.
  - `HttpOnly; SameSite=Lax` cookie sessions (`Secure` enabled automatically over HTTPS or `COOKIE_SECURE=true`) with automatic expired-session pruning.
  - Security headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`), same-origin CSRF checks on mutations, and auth rate limiting.
- **Multi-Backend Database Support**:
  - **PostgreSQL / Supabase Pooler** when `DATABASE_URL` is configured (or `DB_BACKEND=postgres`).
  - **Supabase HTTPS API** when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured (or `DB_BACKEND=supabase`).
  - **SQLite** (`data/progress_tracker.db`) automatically when neither is set (or `DB_BACKEND=sqlite`).

---

## Option A: Setting Up Supabase

1. **Create the Tables in Supabase**
   - Open your Supabase Dashboard → **SQL Editor** → **New Query**.
   - Paste [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   - This creates `public.users`, `public.sessions`, `public.tasks`, and `public.task_assignments`, adds indexes, and enables Row Level Security (RLS).

2. **Configure `.env`**
   ```bash
   cp .env.example .env
   ```
   Set one of these in `.env`:
   - **Recommended if `*.supabase.co` HTTPS is blocked by your ISP**: Copy your **Session pooler** URI from Supabase Dashboard → **Connect** → **Session pooler**:
     ```env
     NODE_ENV=production
     DATABASE_URL=postgresql://postgres.<your-project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
     ```
     Then initialize/verify the schema with:
     ```bash
     npm run db:setup:postgres
     ```
   - **Or via Supabase HTTPS API** (from **Project Settings → API Keys**):
     ```env
     NODE_ENV=production
     SUPABASE_URL=https://<your-project-ref>.supabase.co
     SUPABASE_SERVICE_ROLE_KEY=<your-secret-or-service-role-key>
     ```
     Then verify with:
     ```bash
     npm run db:setup:supabase
     ```
   *(Keep database secrets server-only; never expose them in frontend code or commit `.env`.)*

---

## Option B: Local SQLite Setup

If `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are not set, the app uses local SQLite (`data/progress_tracker.db`):

- Initialize empty schema: `npm run db:setup`
- Reset database to an empty schema: `npm run db:reset`

---

## Running in Production

```bash
NODE_ENV=production npm start
```

Open the URL printed in the terminal (default `http://127.0.0.1:3000` in development, `http://0.0.0.0:3000` in production). On first visit with an empty database, create your initial **Leader / Mentor** or **Admin** account in the browser.

## Running Tests

```bash
npm test
```
