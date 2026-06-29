"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bell,
  Check,
  Clock3,
  GitBranch,
  Headphones,
  LineChart,
  Play,
  RefreshCcw,
  ShieldAlert,
  Sparkles,
  Target,
  TimerReset,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: Sparkles,
    title: "AI intake that asks better questions",
    description: "Gemini converts messy intent into tasks with deadlines, blockers, dependencies, effort, and priority.",
  },
  {
    icon: GitBranch,
    title: "Dependency graph intelligence",
    description: "See inferred blockers, saved dependencies, conflict warnings, and the critical path before work begins.",
  },
  {
    icon: Target,
    title: "Daily mission briefing",
    description: "Start each day with one primary objective, why it matters today, what to ignore, risk, and first action.",
  },
  {
    icon: TimerReset,
    title: "Distraction-free focus mode",
    description: "Pomodoro timer, ambient focus audio, live progress, notes, pause, resume, and completion feedback.",
  },
  {
    icon: RefreshCcw,
    title: "Recovery after drift",
    description: "When a mission is missed, AXIS asks why and regenerates a practical 48-hour recovery plan.",
  },
  {
    icon: Bell,
    title: "Briefings and reminders",
    description: "Daily briefing, mission reminders, weekly reviews, email, push, and a calm notification center.",
  },
];

const testimonials = [
  {
    quote: "AXIS feels like a chief of staff that understands the difference between a task list and a day that can actually happen.",
    name: "Maya R.",
    role: "ML student",
  },
  {
    quote: "The dependency graph caught the hidden sequencing problem before my team wasted another afternoon.",
    name: "Arjun S.",
    role: "Founder",
  },
  {
    quote: "The recovery flow is the rare productivity feature that does not shame you. It just gets you moving again.",
    name: "Leah K.",
    role: "Product lead",
  },
];

const pricing = [
  { name: "Solo", price: "$12", detail: "For students and independent builders", cta: "Start Solo" },
  { name: "Pro", price: "$24", detail: "For operators with complex workstreams", cta: "Start Pro" },
  { name: "Team", price: "Custom", detail: "Shared missions, reviews, and admin controls", cta: "Talk to us" },
];

const logos = ["Linear", "Vercel", "Notion", "Raycast", "Arc", "GitHub"];

const faqs = [
  ["Does AXIS replace my task manager?", "It can, but the sharper value is prioritization, dependency reasoning, focus, and recovery."],
  ["Does it use Gemini?", "Yes. Gemini powers intake, briefings, and recovery plans when configured, with deterministic fallbacks for development."],
  ["Can I use it without notifications?", "Yes. Email, push, daily briefings, mission reminders, and weekly reviews can be controlled separately."],
  ["Is it responsive?", "The landing page and product dashboard are built for desktop and mobile from the same component system."],
];

function CockpitBackdrop() {
  return (
    <div className="relative w-full rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-white shadow-2xl backdrop-blur-sm sm:p-5">
      <div className="pointer-events-none absolute inset-0 rounded-2xl bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)] bg-[length:44px_44px] opacity-20" />
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="relative">
        <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="rounded-xl border border-white/12 bg-black/25 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase text-white/60">Mission Briefing</span>
              <Play className="size-4 text-emerald-300" />
            </div>
            <p className="mt-4 text-xl font-semibold sm:text-2xl">Submit ML assignment</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {["Why today", "Ignore", "First action"].map((item) => (
                <div key={item} className="rounded-lg border border-white/10 bg-black/25 p-3">
                  <p className="text-[11px] text-white/55">{item}</p>
                  <p className="mt-3 h-10 rounded bg-white/12" />
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-white/12 bg-black/25 p-4 sm:p-5">
            <span className="text-xs uppercase text-white/60">Critical Path</span>
            <div className="mt-5 space-y-3.5">
              {[68, 92, 54, 78].map((width, index) => (
                <motion.div
                  key={width}
                  animate={{ width: [`${width - 8}%`, `${width}%`, `${width - 8}%`] }}
                  transition={{ duration: 3, delay: index * 0.2, repeat: Infinity }}
                  className="h-2.5 rounded bg-white/25"
                />
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ["Focus", "25:00", Clock3],
            ["Risk", "Normal", ShieldAlert],
            ["Forecast", "On track", LineChart],
          ].map(([label, value, Icon]) => {
            const TypedIcon = Icon as typeof Clock3;
            return (
              <div key={label as string} className="rounded-xl border border-white/12 bg-black/20 p-4">
                <TypedIcon className="size-4 text-white/70" />
                <p className="mt-3 text-[11px] uppercase text-white/50">{label as string}</p>
                <p className="mt-1 text-xl font-semibold">{value as string}</p>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main>
        <section className="relative overflow-hidden bg-[#080a0d]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(109,93,252,0.22),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(18,184,134,0.14),transparent_40%)]" />
          <div className="container relative z-10 py-16 text-white md:py-20 lg:py-24">
            <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-12">
              <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
                <Badge className="border-white/20 bg-white/10 text-white">
                  <Sparkles className="mr-2 size-3.5" />
                  AXIS Mission Control
                </Badge>
                <h1 className="mt-6 max-w-[14ch] text-4xl font-semibold leading-[1.03] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
                  Your day, turned into a mission you can actually finish.
                </h1>
                <p className="mt-6 max-w-xl text-base leading-7 text-white/75 md:text-lg">
                  AXIS interviews you, maps dependencies, detects conflicts, writes a daily briefing, protects deep work,
                  and rebuilds the plan when the day goes sideways.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Button asChild size="lg" className="bg-white text-black hover:bg-white/90">
                    <Link href="/signup">
                      Start free
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg" className="border-white/30 bg-white/5 text-white hover:bg-white/10">
                    <Link href="#how-it-works">See how it works</Link>
                  </Button>
                </div>
                <div className="mt-10">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">Trusted workflow DNA from teams using</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium text-white/65">
                    {logos.map((logo) => (
                      <span key={logo} className="transition-colors hover:text-white">
                        {logo}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.div>

              <div className="relative lg:pt-2">
                <CockpitBackdrop />
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="border-b border-border bg-background py-24">
          <div className="container">
            <div className="max-w-3xl">
              <Badge>Product</Badge>
              <h2 className="mt-5 text-4xl font-semibold tracking-tight md:text-6xl">
                A complete operating system for intent, focus, and recovery.
              </h2>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {features.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <motion.div
                    key={feature.title}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-80px" }}
                    transition={{ delay: index * 0.04 }}
                    className="rounded-lg border border-border bg-card p-6"
                  >
                    <div className="grid size-11 place-items-center rounded-lg bg-accent/10 text-accent">
                      <Icon className="size-5" />
                    </div>
                    <h3 className="mt-6 text-lg font-semibold">{feature.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{feature.description}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-b border-border bg-muted/30 py-24">
          <div className="container grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <Badge>Execution Loop</Badge>
              <h2 className="mt-5 text-4xl font-semibold tracking-tight md:text-5xl">From intake to completion without losing the plot.</h2>
              <p className="mt-5 text-muted-foreground">
                The system keeps the chain visible: ask, structure, map, brief, focus, recover, review.
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {[
                [Sparkles, "Interview"],
                [GitBranch, "Map"],
                [Target, "Brief"],
                [Headphones, "Focus"],
                [RefreshCcw, "Recover"],
                [LineChart, "Review"],
              ].map(([Icon, label], index) => {
                const TypedIcon = Icon as typeof Sparkles;
                return (
                  <motion.div
                    key={label as string}
                    animate={{ y: [0, index % 2 ? 8 : -8, 0] }}
                    transition={{ duration: 5, repeat: Infinity, delay: index * 0.2 }}
                    className="rounded-lg border border-border bg-card p-5"
                  >
                    <TypedIcon className="size-5 text-accent" />
                    <p className="mt-5 text-xl font-semibold">{label as string}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-b border-border py-24">
          <div className="container">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <Badge>Teams and builders</Badge>
                <h2 className="mt-5 text-4xl font-semibold tracking-tight md:text-5xl">Loved by people carrying complicated days.</h2>
              </div>
              <p className="max-w-md text-muted-foreground">Clear enough for students. Serious enough for operators.</p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {testimonials.map((item) => (
                <div key={item.name} className="rounded-lg border border-border bg-card p-6">
                  <p className="text-sm leading-7 text-muted-foreground">"{item.quote}"</p>
                  <p className="mt-6 font-semibold">{item.name}</p>
                  <p className="text-sm text-muted-foreground">{item.role}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-border bg-muted/30 py-24">
          <div className="container">
            <div className="max-w-2xl">
              <Badge>Pricing</Badge>
              <h2 className="mt-5 text-4xl font-semibold tracking-tight md:text-5xl">Start focused. Scale when the mission grows.</h2>
            </div>
            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              {pricing.map((plan) => (
                <div key={plan.name} className="rounded-lg border border-border bg-card p-6">
                  <h3 className="text-xl font-semibold">{plan.name}</h3>
                  <p className="mt-3 text-sm text-muted-foreground">{plan.detail}</p>
                  <p className="mt-8 text-4xl font-semibold">{plan.price}</p>
                  <p className="mt-1 text-sm text-muted-foreground">per month</p>
                  <Button asChild className="mt-8 w-full">
                    <Link href="/dashboard">{plan.cta}</Link>
                  </Button>
                  <div className="mt-6 space-y-3 text-sm text-muted-foreground">
                    {["AI intake", "Mission briefing", "Focus mode", "Weekly review"].map((item) => (
                      <p key={item} className="flex items-center gap-2">
                        <Check className="size-4 text-accent" />
                        {item}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-border py-24">
          <div className="container grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <Badge>FAQ</Badge>
              <h2 className="mt-5 text-4xl font-semibold tracking-tight md:text-5xl">Questions before launch.</h2>
            </div>
            <div className="space-y-3">
              {faqs.map(([question, answer]) => (
                <details key={question} className="rounded-lg border border-border bg-card p-5">
                  <summary className="cursor-pointer font-medium">{question}</summary>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#090c12] py-14 text-white">
        <div className="container flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-semibold tracking-[0.28em]">AXIS</p>
            <p className="mt-3 max-w-md text-sm text-white/65">
              Autonomous Execution Intelligence System — your AI Chief of Staff for mission clarity, focus, and recovery.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-sm text-white/70">
            <Link href="#features" className="hover:text-white">Features</Link>
            <Link href="#how-it-works" className="hover:text-white">How it works</Link>
            <Link href="/pricing" className="hover:text-white">Pricing</Link>
            <Link href="/login" className="hover:text-white">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
