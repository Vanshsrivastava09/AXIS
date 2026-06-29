-- 0001_init.sql
-- Initial schema for AXIS (users, tasks, subtasks, dependencies, missions, analytics, patterns, daily_briefings, drift_logs)

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users
CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  full_name text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  metadata jsonb
);

-- Tasks
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'pending',
  priority smallint DEFAULT 0,
  due_date timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  metadata jsonb
);

-- Subtasks
CREATE TABLE public.subtasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  title text NOT NULL,
  completed boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Dependencies
CREATE TABLE public.dependencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  depends_on_task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  CONSTRAINT unique_dependency UNIQUE (task_id, depends_on_task_id)
);

-- Missions
CREATE TABLE public.missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  status text DEFAULT 'active',
  start_date date,
  end_date date,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  metadata jsonb
);

-- Analytics
CREATE TABLE public.analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  metadata jsonb,
  created_at timestamptz DEFAULT now()
);

-- Patterns
CREATE TABLE public.patterns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  schedule jsonb NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Daily briefings
CREATE TABLE public.daily_briefings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  date date NOT NULL,
  content jsonb,
  created_at timestamptz DEFAULT now()
);

-- Drift logs
CREATE TABLE public.drift_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  drift_type text NOT NULL,
  details jsonb,
  created_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX idx_tasks_user_id ON public.tasks(user_id);
CREATE INDEX idx_tasks_created_at ON public.tasks(created_at);
CREATE INDEX idx_subtasks_task_id ON public.subtasks(task_id);
CREATE INDEX idx_missions_user_id ON public.missions(user_id);
CREATE INDEX idx_analytics_user_event ON public.analytics(user_id, event_type);
CREATE INDEX idx_patterns_user_id ON public.patterns(user_id);
CREATE UNIQUE INDEX idx_daily_briefings_user_date ON public.daily_briefings(user_id, date);
CREATE INDEX idx_drift_logs_user ON public.drift_logs(user_id);

-- Row Level Security (RLS)

-- Users: owners can select/update/delete/insert their own profile
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_owner_policy ON public.users
  FOR ALL
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Tasks: owners only
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY tasks_owner_policy ON public.tasks
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Subtasks: owners only via parent task
ALTER TABLE public.subtasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY subtasks_owner_policy ON public.subtasks
  FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = auth.uid())
  );

-- Dependencies: owners only if both tasks belong to owner
ALTER TABLE public.dependencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY dependencies_owner_policy ON public.dependencies
  FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.tasks t2 WHERE t2.id = depends_on_task_id AND t2.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.tasks t2 WHERE t2.id = depends_on_task_id AND t2.user_id = auth.uid())
  );

-- Missions: owners only
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
CREATE POLICY missions_owner_policy ON public.missions
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Analytics: owners can read/insert their events; service role can insert
ALTER TABLE public.analytics ENABLE ROW LEVEL SECURITY;
CREATE POLICY analytics_owner_select ON public.analytics
  FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY analytics_owner_insert ON public.analytics
  FOR INSERT
  WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');

-- Patterns: owners only
ALTER TABLE public.patterns ENABLE ROW LEVEL SECURITY;
CREATE POLICY patterns_owner_policy ON public.patterns
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Daily briefings: owners only
ALTER TABLE public.daily_briefings ENABLE ROW LEVEL SECURITY;
CREATE POLICY daily_briefings_owner_policy ON public.daily_briefings
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Drift logs: service role and owners can read/insert
ALTER TABLE public.drift_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY drift_logs_owner_select ON public.drift_logs
  FOR SELECT
  USING (auth.uid() = user_id OR auth.role() = 'service_role');
CREATE POLICY drift_logs_owner_insert ON public.drift_logs
  FOR INSERT
  WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');

-- End of migration
