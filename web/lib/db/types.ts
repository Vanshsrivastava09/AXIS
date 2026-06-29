import { z } from "zod";

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  full_name: z.string().nullable().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  metadata: z.any().nullable().optional(),
});
export type User = z.infer<typeof UserSchema>;

export const TaskSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable().optional(),
  status: z.string(),
  priority: z.number().int().optional(),
  due_date: z.string().nullable().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  metadata: z.any().nullable().optional(),
});
export type Task = z.infer<typeof TaskSchema>;

export const SubtaskSchema = z.object({
  id: z.string().uuid(),
  task_id: z.string().uuid(),
  title: z.string(),
  completed: z.boolean().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});
export type Subtask = z.infer<typeof SubtaskSchema>;

export const DependencySchema = z.object({
  id: z.string().uuid(),
  task_id: z.string().uuid(),
  depends_on_task_id: z.string().uuid(),
});
export type Dependency = z.infer<typeof DependencySchema>;

export const MissionSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable().optional(),
  status: z.string().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  metadata: z.any().nullable().optional(),
});
export type Mission = z.infer<typeof MissionSchema>;

export const AnalyticsSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid().nullable().optional(),
  event_type: z.string(),
  metadata: z.any().nullable().optional(),
  created_at: z.string().optional(),
});
export type Analytics = z.infer<typeof AnalyticsSchema>;

export const PatternSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string(),
  schedule: z.any(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});
export type Pattern = z.infer<typeof PatternSchema>;

export const DailyBriefingSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  date: z.string(),
  content: z.any().nullable().optional(),
  created_at: z.string().optional(),
});
export type DailyBriefing = z.infer<typeof DailyBriefingSchema>;

export const DriftLogSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid().nullable().optional(),
  entity_type: z.string(),
  entity_id: z.string().uuid().nullable().optional(),
  drift_type: z.string(),
  details: z.any().nullable().optional(),
  created_at: z.string().optional(),
});
export type DriftLog = z.infer<typeof DriftLogSchema>;
