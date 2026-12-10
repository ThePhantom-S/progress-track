-- Team Progress Tracker - Supabase (PostgreSQL) Schema
-- Paste and run this in your Supabase Dashboard -> SQL Editor.

CREATE TABLE IF NOT EXISTS public.users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sessions (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tasks (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phase TEXT NOT NULL DEFAULT 'General',
  technology TEXT NOT NULL DEFAULT 'General',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  assignment_type TEXT NOT NULL CHECK (assignment_type IN ('individual', 'general')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE,
  created_by BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS phase TEXT NOT NULL DEFAULT 'General';
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS technology TEXT NOT NULL DEFAULT 'General';

CREATE TABLE IF NOT EXISTS public.task_assignments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id BIGINT NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  progress_note TEXT NOT NULL DEFAULT '',
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (task_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON public.tasks(created_by);
CREATE INDEX IF NOT EXISTS idx_tasks_assignment_type ON public.tasks(assignment_type);
CREATE INDEX IF NOT EXISTS idx_tasks_phase ON public.tasks(phase);
CREATE INDEX IF NOT EXISTS idx_tasks_technology ON public.tasks(technology);
CREATE INDEX IF NOT EXISTS idx_assignments_user_id ON public.task_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_task_id ON public.task_assignments(task_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON public.task_assignments(status);

-- Keep Row Level Security enabled so Supabase anon/browser keys cannot read or mutate
-- tables directly; the Node backend authenticates using SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignments ENABLE ROW LEVEL SECURITY;
