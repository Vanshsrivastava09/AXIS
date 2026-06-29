"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiClient } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const timezoneOptions = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Kolkata",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Australia/Sydney",
];

const onboardingSchema = z.object({
  role: z.enum(["Student", "Professional", "Founder"]),
  workingHoursStart: z.string().min(1, "Select your work day start"),
  workingHoursEnd: z.string().min(1, "Select your work day end"),
  peakFocusStart: z.string().min(1, "Select your peak focus start"),
  peakFocusEnd: z.string().min(1, "Select your peak focus end"),
  sleepTime: z.string().min(1, "Enter your preferred sleep time"),
  timezone: z.string().min(1, "Choose your timezone"),
  goals: z.string().min(10, "Tell us a goal in at least 10 characters"),
});

type OnboardingValues = z.infer<typeof onboardingSchema>;

const steps = [
  { title: "Role", description: "How do you identify in your work life?" },
  { title: "Schedule", description: "Set your working and focus windows." },
  { title: "Rhythm", description: "Define your sleep and timezone preferences." },
  { title: "Goals", description: "Tell AXIS what you want to achieve." },
];

const roleOptions = ["Student", "Professional", "Founder"] as const;

export default function OnboardingPage() {
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      role: "Professional",
      workingHoursStart: "09:00",
      workingHoursEnd: "17:00",
      peakFocusStart: "10:00",
      peakFocusEnd: "14:00",
      sleepTime: "23:00",
      timezone: "UTC",
      goals: "Build stronger focus habits and ship more with less friction.",
    },
  });

  const {
    register,
    trigger,
    handleSubmit,
    formState: { errors },
    watch,
  } = form;

  const values = watch();

  const handleNext = async () => {
    const stepFields: Array<Array<keyof OnboardingValues>> = [
      ["role"],
      ["workingHoursStart", "workingHoursEnd", "peakFocusStart", "peakFocusEnd"],
      ["sleepTime", "timezone"],
      ["goals"],
    ];

    const valid = await trigger(stepFields[step]);
    if (valid) {
      setStep((current) => Math.min(current + 1, steps.length - 1));
    }
  };

  const handleBack = () => {
    setStatusMessage(null);
    setError(null);
    setStep((current) => Math.max(current - 1, 0));
  };

  const onSubmit = async (data: OnboardingValues) => {
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);

    try {
      await Promise.all([
        apiClient.put("/api/v1/auth/profile", {
          role: data.role,
          timezone: data.timezone,
          working_hours: `${data.workingHoursStart}-${data.workingHoursEnd}`,
          focus_time: `${data.peakFocusStart}-${data.peakFocusEnd}`,
        }),
        apiClient.put("/api/v1/auth/settings", {
          reminder_preferences: "all",
          notifications_enabled: true,
          security_alerts: true,
          language: "en",
          ai_voice_enabled: false,
          email_notifications: true,
          theme: "dark",
        }),
      ]);

      setStatusMessage("Your onboarding preferences have been saved.");
    } catch (submitError) {
      if (
        typeof submitError === "object" &&
        submitError !== null &&
        "response" in submitError &&
        typeof (submitError as { response?: { data?: { detail?: string } } }).response?.data?.detail === "string"
      ) {
        setError((submitError as { response?: { data?: { detail?: string } } }).response?.data?.detail ?? "Unable to save preferences.");
      } else {
        setError("Unable to save preferences.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="rounded-[2rem] border border-border bg-card/80 p-6 shadow-[0_30px_80px_rgba(0,0,0,0.18)] backdrop-blur-xl">
          <div className="grid gap-6 lg:grid-cols-[1fr_280px] lg:items-start">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.35em] text-primary">Onboarding</p>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Build your personal AXIS experience.
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Answer a few questions about your role, workflow, and goals so AXIS can match your rhythm.
              </p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-muted/30 p-4 text-sm text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">Progress</span>
                <span>{step + 1}/{steps.length}</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-background/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all"
                  style={{ width: `${((step + 1) / steps.length) * 100}%` }}
                />
              </div>
              <div className="mt-4 space-y-3">
                {steps.map((item, index) => (
                  <div key={item.title} className="flex items-center gap-3">
                    <div
                      className={`grid h-9 w-9 place-items-center rounded-2xl border text-xs font-semibold transition ${
                        index <= step
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {index + 1}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-[1.75rem] border border-white/10 bg-background/60 p-6 shadow-inner-soft">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  {step === 0 && (
                    <div className="space-y-6">
                      <div className="grid gap-4 sm:grid-cols-3">
                        {roleOptions.map((option) => (
                          <button
                            key={option}
                            type="button"
                            className={`rounded-3xl border p-5 text-left transition-all hover:border-primary/70 hover:bg-primary/5 ${
                              values.role === option
                                ? "border-primary bg-primary/10"
                                : "border-border bg-muted/20"
                            }`}
                            onClick={() => form.setValue("role", option)}
                          >
                            <p className="text-sm font-semibold text-foreground">{option}</p>
                            <p className="mt-2 text-xs text-muted-foreground">
                              {option === "Student"
                                ? "Study routines and learning priorities"
                                : option === "Professional"
                                ? "Structured workday planning"
                                : "Startup focus and founder priorities"}
                            </p>
                          </button>
                        ))}
                      </div>
                      {errors.role ? (
                        <p className="text-sm text-rose-300">{errors.role.message}</p>
                      ) : null}
                    </div>
                  )}

                  {step === 1 && (
                    <div className="grid gap-6 lg:grid-cols-2">
                      <div className="rounded-3xl border border-border bg-muted/30 p-5">
                        <p className="text-sm font-semibold text-foreground">Working hours</p>
                        <div className="mt-4 grid gap-4">
                          <label className="space-y-2 text-sm text-muted-foreground">
                            Start
                            <Input type="time" {...register("workingHoursStart")} />
                            {errors.workingHoursStart ? (
                              <span className="text-xs text-rose-300">{errors.workingHoursStart.message}</span>
                            ) : null}
                          </label>
                          <label className="space-y-2 text-sm text-muted-foreground">
                            End
                            <Input type="time" {...register("workingHoursEnd")} />
                            {errors.workingHoursEnd ? (
                              <span className="text-xs text-rose-300">{errors.workingHoursEnd.message}</span>
                            ) : null}
                          </label>
                        </div>
                      </div>
                      <div className="rounded-3xl border border-border bg-muted/30 p-5">
                        <p className="text-sm font-semibold text-foreground">Peak focus</p>
                        <div className="mt-4 grid gap-4">
                          <label className="space-y-2 text-sm text-muted-foreground">
                            Start
                            <Input type="time" {...register("peakFocusStart")} />
                            {errors.peakFocusStart ? (
                              <span className="text-xs text-rose-300">{errors.peakFocusStart.message}</span>
                            ) : null}
                          </label>
                          <label className="space-y-2 text-sm text-muted-foreground">
                            End
                            <Input type="time" {...register("peakFocusEnd")} />
                            {errors.peakFocusEnd ? (
                              <span className="text-xs text-rose-300">{errors.peakFocusEnd.message}</span>
                            ) : null}
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="grid gap-6 lg:grid-cols-2">
                      <div className="rounded-3xl border border-border bg-muted/30 p-5">
                        <p className="text-sm font-semibold text-foreground">Sleep rhythm</p>
                        <label className="mt-4 flex flex-col gap-2 text-sm text-muted-foreground">
                          Bedtime
                          <Input type="time" {...register("sleepTime")} />
                          {errors.sleepTime ? (
                            <span className="text-xs text-rose-300">{errors.sleepTime.message}</span>
                          ) : null}
                        </label>
                      </div>
                      <div className="rounded-3xl border border-border bg-muted/30 p-5">
                        <p className="text-sm font-semibold text-foreground">Timezone</p>
                        <label className="mt-4 flex flex-col gap-2 text-sm text-muted-foreground">
                          <select
                            className="flex h-11 w-full rounded-xl border border-input bg-background/70 px-4 py-2 text-sm shadow-inner-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            {...register("timezone")}
                          >
                            {timezoneOptions.map((zone) => (
                              <option key={zone} value={zone}>
                                {zone}
                              </option>
                            ))}
                          </select>
                          {errors.timezone ? (
                            <span className="text-xs text-rose-300">{errors.timezone.message}</span>
                          ) : null}
                        </label>
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-4">
                      <label className="block text-sm font-medium text-foreground">What are your top goals?</label>
                      <Textarea rows={6} {...register("goals")} />
                      {errors.goals ? (
                        <span className="text-xs text-rose-300">{errors.goals.message}</span>
                      ) : null}
                      <div className="rounded-3xl border border-border bg-muted/30 p-5 text-sm text-muted-foreground">
                        <p className="font-semibold text-foreground">Review</p>
                        <ul className="mt-3 space-y-2 text-sm">
                          <li>
                            <span className="font-medium text-foreground">Role:</span> {values.role}
                          </li>
                          <li>
                            <span className="font-medium text-foreground">Work window:</span> {values.workingHoursStart}–{values.workingHoursEnd}
                          </li>
                          <li>
                            <span className="font-medium text-foreground">Peak focus:</span> {values.peakFocusStart}–{values.peakFocusEnd}
                          </li>
                          <li>
                            <span className="font-medium text-foreground">Sleep time:</span> {values.sleepTime}
                          </li>
                          <li>
                            <span className="font-medium text-foreground">Timezone:</span> {values.timezone}
                          </li>
                        </ul>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              {statusMessage ? (
                <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-200">
                  {statusMessage}
                </div>
              ) : null}

              {error ? (
                <div className="rounded-3xl border border-rose-500/20 bg-rose-500/5 p-4 text-sm text-rose-200">
                  {error}
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleBack}
                  disabled={step === 0 || submitting}
                >
                  Back
                </Button>
                {step < steps.length - 1 ? (
                  <Button type="button" onClick={handleNext} disabled={submitting}>
                    Continue
                  </Button>
                ) : (
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Saving preferences..." : "Finish onboarding"}
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
