-- seed.sql
-- NOTE: Run this script with elevated privileges (service_role) or from the Supabase SQL editor as an admin.

-- Example user id to use in local/dev: replace with your auth user id when needed
INSERT INTO public.users (id, email, full_name, metadata)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'demo@example.com', 'Demo User', '{"demo": true}')
ON CONFLICT (email) DO NOTHING;

-- Create sample mission
INSERT INTO public.missions (user_id, title, description, start_date, end_date, status)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'Get started with AXIS', 'Complete onboarding and explore tasks', current_date, current_date + 30, 'active');

-- Sample tasks
INSERT INTO public.tasks (user_id, title, description, status, priority)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'Setup workspace', 'Connect integrations and customize preferences', 'pending', 1),
  ('11111111-1111-4111-8111-111111111111', 'Complete onboarding', 'Finish AXIS onboarding flow', 'pending', 2);

-- Fetch created task ids to create subtasks
WITH t AS (
  SELECT id FROM public.tasks WHERE user_id = '11111111-1111-4111-8111-111111111111' ORDER BY created_at LIMIT 2
)
INSERT INTO public.subtasks (task_id, title)
SELECT id, 'First step' FROM t
UNION ALL
SELECT id, 'Second step' FROM t;

-- Sample analytics events
INSERT INTO public.analytics (user_id, event_type, metadata)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'onboarding_completed', '{"source":"seed"}'),
  ('11111111-1111-4111-8111-111111111111', 'task_created', '{"task":"Complete onboarding"}');

-- Sample pattern
INSERT INTO public.patterns (user_id, name, schedule)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'Deep Work Blocks', '{"days":[1,2,3,4,5],"start":"10:00","end":"12:00"}');

-- Daily briefing
INSERT INTO public.daily_briefings (user_id, date, content)
VALUES
  ('11111111-1111-4111-8111-111111111111', current_date, '{"summary":"Welcome to AXIS"}');

-- Drift log
INSERT INTO public.drift_logs (user_id, entity_type, drift_type, details)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'task', 'created', '{"task":"Complete onboarding"}');
