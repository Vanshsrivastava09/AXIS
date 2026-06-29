"use client";

import { MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  Calendar,
  CheckCircle2,
  CirclePause,
  CirclePlay,
  Clock3,
  GitBranch,
  Headphones,
  LineChart,
  ListChecks,
  Mail,
  Move,
  Play,
  RefreshCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  TimerReset,
  Trophy,
  User,
  Activity,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { env } from "@/lib/env";
import { cn } from "@/lib/utils";

type GraphNode = {
  id: number;
  title: string;
  outcome: string;
  deadline: string;
  estimate_minutes: number;
  importance: number;
  first_action: string;
  blocker: string;
  dependencies_note: string;
  score: number;
  blocked: boolean;
  x: number;
  y: number;
  critical: boolean;
};

type GraphEdge = {
  source: number;
  target: number;
  kind: "saved" | "explicit" | "inferred";
  reason: string;
};

type Conflict = {
  type: string;
  message: string;
};

type DependencyGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  critical_path: number[];
  conflicts: Conflict[];
};

type Mission = {
  primary_objective: string;
  why_today: string;
  what_to_ignore: string;
  first_physical_action: string;
  estimated_completion: string;
  risk: string;
  motivational_insight: string;
  task_id: number | null;
};

type Weekly = {
  summary: {
    completion_rate: number;
    focus_hours: number;
    drift_events: number;
    prediction: string;
  };
  series: Array<{ day: string; completion: number; focus_hours: number; drift: number }>;
};

type NotificationItem = {
  id: string;
  channel: string;
  title: string;
  body: string;
  scheduled_for: string;
  enabled: boolean;
};

type Notifications = {
  preferences: Record<string, boolean>;
  items: NotificationItem[];
};

type RecoveryPlan = {
  recovery_type: string;
  new_48_hour_plan: Array<{ window: string; action: string }>;
  updated_priorities: GraphNode[];
  mission_updates: Mission;
  animation: string;
};

const emptyGraph: DependencyGraph = { nodes: [], edges: [], critical_path: [], conflicts: [] };
const emptyMission: Mission = {
  primary_objective: "Generate your first mission",
  why_today: "The briefing engine will prioritize your highest-leverage task.",
  what_to_ignore: "Anything outside the active mission.",
  first_physical_action: "Create or intake a task, then generate the briefing.",
  estimated_completion: "Unknown",
  risk: "No active task context yet",
  motivational_insight: "Clarity arrives after the first concrete action.",
  task_id: null,
};
const emptyWeekly: Weekly = {
  summary: { completion_rate: 0, focus_hours: 0, drift_events: 0, prediction: "Gathering signal" },
  series: [],
};
const emptyNotifications: Notifications = { preferences: {}, items: [] };

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${env.NEXT_PUBLIC_API_URL}${path}`, {
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    ...init,
  });

  if (!response.ok) {
    let message = `Request failed: ${response.status}`;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload?.detail) {
        message = payload.detail;
      }
    } catch {
      // ignore json parsing errors for non-json responses
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Target;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/90 p-4 shadow-sm shadow-black/10">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="size-4 text-accent" />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function MissionCard({
  mission,
  onStart,
  started,
}: {
  mission: Mission;
  onStart: () => void;
  started: boolean;
}) {
  const fields = [
    ["Why Today", mission.why_today],
    ["What To Ignore", mission.what_to_ignore],
    ["First Physical Action", mission.first_physical_action],
    ["Estimated Completion", mission.estimated_completion],
    ["Risk", mission.risk],
    ["Motivational Insight", mission.motivational_insight],
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="overflow-hidden rounded-2xl border border-border bg-card/95 shadow-lg shadow-black/20"
    >
      <div className="relative border-b border-border bg-foreground px-5 py-6 text-background md:px-6">
        <div className="pointer-events-none absolute inset-0 opacity-30 hero-radial" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Badge className="border-background/20 bg-background/10 text-background">
              <Sparkles className="mr-2 size-3.5" />
              Today&apos;s Executive Briefing
            </Badge>
            <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight md:text-5xl">
              {mission.primary_objective}
            </h1>
          </div>
          <Button className="bg-background text-foreground hover:bg-background/90" onClick={onStart}>
            {started ? <CheckCircle2 className="size-4" /> : <Play className="size-4" />}
            {started ? "Mission Started" : "Start Mission"}
          </Button>
        </div>
      </div>
      <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3 md:p-6">
        {fields.map(([label, value], index) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04 }}
            className="rounded-xl border border-border bg-background/70 p-4"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-2 text-sm leading-6">{value}</p>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}

function DependencyGraphCard({ graph }: { graph: DependencyGraph }) {
  const [positions, setPositions] = useState<Record<number, { x: number; y: number }>>({});
  const [dragging, setDragging] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    setPositions(Object.fromEntries(graph.nodes.map((node) => [node.id, { x: node.x, y: node.y }])));
  }, [graph.nodes]);

  const getPoint = (event: MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge className="border-accent/25 bg-accent/10 text-accent">
            <GitBranch className="mr-2 size-3.5" />
            Dependency Graph
          </Badge>
          <h2 className="mt-3 text-xl font-semibold">Critical path and conflicts</h2>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Move className="size-4" />
          Drag nodes
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-border bg-background">
        <svg
          ref={svgRef}
          viewBox="0 0 820 520"
          className="h-[420px] w-full touch-none"
          onMouseMove={(event) => {
            if (dragging === null) return;
            const point = getPoint(event);
            setPositions((current) => ({ ...current, [dragging]: point }));
          }}
          onMouseUp={() => setDragging(null)}
          onMouseLeave={() => setDragging(null)}
        >
          <defs>
            <marker id="arrow" markerHeight="8" markerWidth="8" orient="auto" refX="7" refY="4">
              <path d="M0,0 L8,4 L0,8 Z" className="fill-muted-foreground" />
            </marker>
          </defs>
          {graph.edges.map((edge) => {
            const source = positions[edge.source];
            const target = positions[edge.target];
            if (!source || !target) return null;
            const critical = graph.critical_path.includes(edge.source) && graph.critical_path.includes(edge.target);
            return (
              <motion.line
                key={`${edge.source}-${edge.target}`}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
                strokeWidth={critical ? 3 : 1.5}
                className={critical ? "stroke-accent" : "stroke-muted-foreground/50"}
                markerEnd="url(#arrow)"
              />
            );
          })}
          {graph.nodes.map((node) => {
            const position = positions[node.id] ?? { x: node.x, y: node.y };
            return (
              <motion.g
                key={node.id}
                animate={{ x: position.x, y: position.y }}
                transition={{ type: "spring", stiffness: 260, damping: 30 }}
                onMouseDown={() => setDragging(node.id)}
                className="cursor-grab active:cursor-grabbing"
              >
                <rect
                  x="-86"
                  y="-34"
                  width="172"
                  height="68"
                  rx="8"
                  className={cn(
                    "fill-card stroke-border",
                    node.critical && "stroke-accent",
                    node.blocked && "stroke-destructive",
                  )}
                  strokeWidth={node.critical ? 2.5 : 1.5}
                />
                <text x="-70" y="-8" className="fill-foreground text-[12px] font-semibold">
                  {node.title.length > 22 ? `${node.title.slice(0, 22)}...` : node.title}
                </text>
                <text x="-70" y="14" className="fill-muted-foreground text-[11px]">
                  P{node.importance} • {Math.round(node.estimate_minutes / 60 * 10) / 10}h • {node.deadline}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-background/60 p-4">
          <p className="text-sm font-medium">Critical Path</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {graph.critical_path.length
              ? graph.critical_path
                  .map((id) => graph.nodes.find((node) => node.id === id)?.title)
                  .filter(Boolean)
                  .join(" -> ")
              : "No path yet"}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-4">
          <p className="text-sm font-medium">Conflict Detection</p>
          <div className="mt-2 space-y-2">
            {graph.conflicts.length ? (
              graph.conflicts.slice(0, 3).map((conflict, index) => (
                <p key={`${conflict.type}-${index}`} className="text-sm text-destructive">
                  {conflict.message}
                </p>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No deadline or capacity conflicts detected.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function FocusMode({ mission }: { mission: Mission }) {
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [notes, setNotes] = useState("");
  const [music, setMusic] = useState(false);
  const [complete, setComplete] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setSeconds((current) => {
        if (current <= 1) {
          setRunning(false);
          setComplete(true);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!music) {
      oscillatorRef.current?.stop();
      audioRef.current?.close();
      oscillatorRef.current = null;
      audioRef.current = null;
      return;
    }
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 174;
    gain.gain.value = 0.018;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    audioRef.current = context;
    oscillatorRef.current = oscillator;
    gainRef.current = gain;
    return () => {
      oscillator.stop();
      context.close();
    };
  }, [music]);

  const progress = Math.round(((25 * 60 - seconds) / (25 * 60)) * 100);
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainingSeconds = (seconds % 60).toString().padStart(2, "0");

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <Badge>
            <TimerReset className="mr-2 size-3.5" />
            Focus Mode
          </Badge>
          <h2 className="mt-3 text-xl font-semibold">Distraction-free sprint</h2>
        </div>
        <Button variant="outline" size="icon" onClick={() => setMusic((value) => !value)} aria-label="Toggle background music">
          <Headphones className={cn("size-4", music && "text-accent")} />
        </Button>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[220px_1fr]">
        <div className="grid place-items-center rounded-lg border border-border bg-background/60 p-5">
          <div className="relative grid size-44 place-items-center rounded-full border-8 border-muted">
            <div
              className="absolute inset-[-8px] rounded-full border-8 border-accent"
              style={{ clipPath: `inset(${100 - progress}% 0 0 0)` }}
            />
            <div className="text-center">
              <p className="text-4xl font-semibold tabular-nums">{minutes}:{remainingSeconds}</p>
              <p className="mt-1 text-xs text-muted-foreground">{progress}% complete</p>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <Button size="sm" onClick={() => setRunning(true)} disabled={running}>
              <CirclePlay className="size-4" />
              Resume
            </Button>
            <Button size="sm" variant="outline" onClick={() => setRunning(false)} disabled={!running}>
              <CirclePause className="size-4" />
              Pause
            </Button>
          </div>
        </div>
        <div className="space-y-3">
          <div className="rounded-lg border border-border bg-background/60 p-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">Active task</p>
            <p className="mt-2 text-lg font-semibold">{mission.primary_objective}</p>
            <p className="mt-2 text-sm text-muted-foreground">{mission.first_physical_action}</p>
          </div>
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Capture notes, decisions, blockers, or handoff details..."
            className="min-h-32"
          />
          {complete && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300"
            >
              Focus sprint complete. Log the outcome, then choose the next smallest action.
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}

function RecoveryPanel({ onRecover, recovery }: { onRecover: (reason: string, detail: string) => void; recovery: RecoveryPlan | null }) {
  const [reason, setReason] = useState("Blocked");
  const [detail, setDetail] = useState("");

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <Badge className="border-destructive/25 bg-destructive/10 text-destructive">
        <RefreshCcw className="mr-2 size-3.5" />
        Recovery
      </Badge>
      <h2 className="mt-3 text-xl font-semibold">I missed today's mission</h2>
      <p className="mt-2 text-sm text-muted-foreground">Gemini asks why, then regenerates a 48-hour recovery plan.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {["Blocked", "Drifted", "Emergency"].map((item) => (
          <Button key={item} variant={reason === item ? "default" : "outline"} onClick={() => setReason(item)}>
            {item}
          </Button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Input value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="What happened?" />
        <Button onClick={() => onRecover(reason, detail)}>
          <Send className="size-4" />
        </Button>
      </div>
      {recovery && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-lg border border-accent/30 bg-accent/10 p-4">
          <p className="font-medium">New 48-hour plan</p>
          <div className="mt-3 space-y-3">
            {recovery.new_48_hour_plan.map((item) => (
              <div key={item.window} className="rounded-md bg-background/70 p-3 text-sm">
                <p className="font-medium">{item.window}</p>
                <p className="mt-1 text-muted-foreground">{item.action}</p>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </section>
  );
}

function WeeklyDashboard({ weekly }: { weekly: Weekly }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <Badge>
            <LineChart className="mr-2 size-3.5" />
            Weekly Dashboard
          </Badge>
          <h2 className="mt-3 text-xl font-semibold">Completion, focus, drift, predictions</h2>
        </div>
        <Badge className="border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
          {weekly.summary.prediction}
        </Badge>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <StatCard label="Completion" value={`${weekly.summary.completion_rate}%`} icon={CheckCircle2} />
        <StatCard label="Focus Hours" value={`${weekly.summary.focus_hours}h`} icon={Clock3} />
        <StatCard label="Drift" value={`${weekly.summary.drift_events}`} icon={ShieldAlert} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="h-72 rounded-lg border border-border bg-background/60 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={weekly.series}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="day" />
              <YAxis />
              <Tooltip />
              <Area type="monotone" dataKey="focus_hours" stroke="hsl(var(--accent))" fill="hsl(var(--accent))" fillOpacity={0.18} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="h-72 rounded-lg border border-border bg-background/60 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly.series}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="day" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="completion" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              <Bar dataKey="drift" fill="hsl(var(--destructive))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}

function NotificationCenter({ notifications }: { notifications: Notifications }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <Badge>
        <Bell className="mr-2 size-3.5" />
        Notification Center
      </Badge>
      <h2 className="mt-3 text-xl font-semibold">Email, push, reminders, reviews</h2>
      <div className="mt-4 grid gap-3">
        {notifications.items.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-4 rounded-lg border border-border bg-background/70 p-4">
            <div className="flex gap-3">
              <span className="grid size-9 place-items-center rounded-md bg-muted">
                {item.channel.includes("email") ? <Mail className="size-4" /> : <Bell className="size-4" />}
              </span>
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
              </div>
            </div>
            <Badge className="shrink-0">{item.scheduled_for}</Badge>
          </div>
        ))}
      </div>
    </section>
  );
}

function CalendarWidget() {
  const today = new Date();
  const currentMonth = today.toLocaleString('default', { month: 'long' });
  const currentYear = today.getFullYear();
  const daysInMonth = new Date(currentYear, today.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, today.getMonth(), 1).getDay();
  
  const days = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    days.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <Badge>
        <Calendar className="mr-2 size-3.5" />
        Calendar
      </Badge>
      <h2 className="mt-3 text-xl font-semibold">{currentMonth} {currentYear}</h2>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-sm">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="p-2 font-medium text-muted-foreground">{day}</div>
        ))}
        {days.map((day, index) => (
          <div
            key={index}
            className={`p-2 rounded-md ${
              day === today.getDate()
                ? 'bg-accent text-accent-foreground font-semibold'
                : day
                ? 'hover:bg-muted cursor-pointer'
                : ''
            }`}
          >
            {day || ''}
          </div>
        ))}
      </div>
    </section>
  );
}

function RecentActivity() {
  const activities = [
    { action: "Completed task", detail: "Submit ML assignment", time: "2 hours ago" },
    { action: "Started focus session", detail: "25:00 - Deep work", time: "4 hours ago" },
    { action: "Created task", detail: "Review PR comments", time: "6 hours ago" },
    { action: "Updated mission", detail: "Changed priority", time: "Yesterday" },
  ];

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <Badge>
        <Activity className="mr-2 size-3.5" />
        Recent Activity
      </Badge>
      <h2 className="mt-3 text-xl font-semibold">Your latest actions</h2>
      <div className="mt-4 space-y-3">
        {activities.map((activity, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className="flex items-start gap-3 rounded-lg border border-border bg-background/70 p-3"
          >
            <div className="grid size-8 place-items-center rounded-full bg-accent/10 text-accent">
              <CheckCircle2 className="size-4" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">{activity.action}</p>
              <p className="text-xs text-muted-foreground">{activity.detail}</p>
            </div>
            <span className="text-xs text-muted-foreground">{activity.time}</span>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function Achievements() {
  const achievements = [
    { name: "First Mission", icon: Trophy, unlocked:true, description: "Completed your first mission" },
    { name: "Focus Master", icon: Headphones, unlocked: true, description: "10 hours of deep focus" },
    { name: "Streak Champion", icon: Sparkles, unlocked: false, description: "7-day completion streak" },
    { name: "Recovery Expert", icon: RefreshCcw, unlocked: false, description: "Used recovery 5 times" },
  ];

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <Badge>
        <Trophy className="mr-2 size-3.5" />
        Achievements
      </Badge>
      <h2 className="mt-3 text-xl font-semibold">Your productivity milestones</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {achievements.map((achievement, index) => {
          const Icon = achievement.icon;
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              className={`rounded-lg border p-3 ${
                achievement.unlocked
                  ? 'border-accent/30 bg-accent/10'
                  : 'border-border bg-muted/30 opacity-60'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`grid size-10 place-items-center rounded-full ${
                  achievement.unlocked ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'
                }`}>
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="font-medium text-sm">{achievement.name}</p>
                  <p className="text-xs text-muted-foreground">{achievement.description}</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function ProfileCard() {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <Badge>
        <User className="mr-2 size-3.5" />
        Profile
      </Badge>
      <h2 className="mt-3 text-xl font-semibold">Your command center</h2>
      <div className="mt-4 flex items-center gap-4">
        <div className="grid size-16 place-items-center rounded-full bg-gradient-to-br from-accent to-primary text-foreground text-2xl font-semibold">
          A
        </div>
        <div>
          <p className="font-semibold">Commander</p>
          <p className="text-sm text-muted-foreground">commander@axis.local</p>
          <div className="mt-2 flex gap-2">
            <Badge className="text-xs border-border bg-background text-foreground">Pro Plan</Badge>
            <Badge className="text-xs bg-accent/10 text-accent">Active</Badge>
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Tasks Completed</span>
          <span className="font-semibold">24</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Focus Hours</span>
          <span className="font-semibold">12.5h</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Current Streak</span>
          <span className="font-semibold">5 days</span>
        </div>
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const [graph, setGraph] = useState<DependencyGraph>(emptyGraph);
  const [mission, setMission] = useState<Mission>(emptyMission);
  const [weekly, setWeekly] = useState<Weekly>(emptyWeekly);
  const [notifications, setNotifications] = useState<Notifications>(emptyNotifications);
  const [recovery, setRecovery] = useState<RecoveryPlan | null>(null);
  const [missionStarted, setMissionStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [graphData, missionData, weeklyData, notificationData] = await Promise.all([
        fetchJson<DependencyGraph>("/api/v1/workspace/graph"),
        fetchJson<Mission>("/api/v1/workspace/mission"),
        fetchJson<Weekly>("/api/v1/workspace/weekly"),
        fetchJson<Notifications>("/api/v1/workspace/notifications"),
      ]);
      setGraph(graphData);
      setMission(missionData);
      setWeekly(weeklyData);
      setNotifications(notificationData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load AXIS workspace data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace().catch(() => setLoading(false));
  }, [loadWorkspace]);

  const criticalHours = useMemo(() => {
    return graph.critical_path.reduce((total, id) => {
      const node = graph.nodes.find((item) => item.id === id);
      return total + (node?.estimate_minutes ?? 0);
    }, 0);
  }, [graph]);

  async function startMission() {
    try {
      await fetchJson("/api/v1/workspace/mission/start", {
        method: "POST",
        body: JSON.stringify({ task_id: mission.task_id }),
      });
      setMissionStarted(true);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start mission.");
    }
  }

  async function recover(reason: string, detail: string) {
    try {
      const result = await fetchJson<RecoveryPlan>("/api/v1/workspace/recovery", {
        method: "POST",
        body: JSON.stringify({ reason, detail }),
      });
      setRecovery(result);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate recovery plan.");
    }
  }

  return (
    <main id="main-content" className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Badge className="border-accent/25 bg-accent/10 text-accent">
            <Sparkles className="mr-2 size-3.5" />
            AXIS Command Center
          </Badge>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">Mission control for focused execution</h1>
          <p className="mt-3 max-w-3xl text-muted-foreground">
            Dependencies, critical path, focus sessions, recovery, predictions, and notifications in one professional cockpit.
          </p>
        </div>
        <Button variant="outline" onClick={() => loadWorkspace()} disabled={loading}>
          <RefreshCcw className="size-4" />
          Refresh
        </Button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4 rounded-2xl border border-dashed border-border bg-card/60 p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-48 w-full" />
          <div className="flex items-center gap-3">
            <Loader label="Loading your mission data" />
          </div>
        </div>
      ) : null}

      {!loading && (
        <div className="grid gap-3 md:grid-cols-4">
          <StatCard label="Open Tasks" value={`${graph.nodes.length}`} icon={ListChecks} />
          <StatCard label="Critical Path" value={`${Math.round((criticalHours / 60) * 10) / 10}h`} icon={GitBranch} />
          <StatCard label="Conflicts" value={`${graph.conflicts.length}`} icon={ShieldAlert} />
          <StatCard label="Reminder Queue" value={`${notifications.items.length}`} icon={Bell} />
        </div>
      )}

      {!loading && <MissionCard mission={mission} onStart={startMission} started={missionStarted} />}

      {!loading && (
        <div className="grid gap-5 2xl:grid-cols-[1.15fr_0.85fr]">
          <DependencyGraphCard graph={graph} />
          <div className="space-y-5">
            <FocusMode mission={mission} />
            <RecoveryPanel onRecover={recover} recovery={recovery} />
          </div>
        </div>
      )}

      {!loading && (
        <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <WeeklyDashboard weekly={weekly} />
          <NotificationCenter notifications={notifications} />
        </div>
      )}

      {!loading && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <CalendarWidget />
          <RecentActivity />
          <Achievements />
          <ProfileCard />
        </div>
      )}
    </main>
  );
}
