"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { AxiosError } from "axios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";

const profileSchema = z.object({
  name: z.string().min(1, "Name is required").max(120, "Name is too long"),
  avatar_url: z.string().url("Avatar URL must be a valid URL").or(z.literal("")).optional(),
  role: z.string().min(1, "Role is required").max(80, "Role is too long"),
  timezone: z.string().min(1, "Timezone is required").max(64, "Timezone is too long"),
  working_hours: z.string().min(3, "Working hours are required").max(60),
  focus_time: z.string().min(3, "Focus time is required").max(60),
});

const settingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  notifications_enabled: z.boolean(),
  security_alerts: z.boolean(),
  language: z.string().min(2, "Language is required").max(20),
  ai_voice_enabled: z.boolean(),
  email_notifications: z.boolean(),
  reminder_preferences: z.string().min(1, "Reminder preference is required").max(120),
});

type ProfileFormValues = z.infer<typeof profileSchema>;
type SettingsFormValues = z.infer<typeof settingsSchema>;

type SettingsApiResponse = {
  theme: "light" | "dark" | "system";
  notifications_enabled: boolean;
  security_alerts: boolean;
  language: string;
  ai_voice_enabled: boolean;
  email_notifications: boolean;
  reminder_preferences: string;
};

type ProfileApiResponse = {
  name: string;
  avatar_url: string | null;
  role: string;
  timezone: string;
  working_hours: string;
  focus_time: string;
};

function getErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return detail.map((d) => d?.msg ?? "Invalid input").join(", ");
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [settingsStatus, setSettingsStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: "",
      avatar_url: "",
      role: "Knowledge worker",
      timezone: "UTC",
      working_hours: "09:00-17:00",
      focus_time: "10:00-12:00",
    },
  });

  const settingsForm = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      theme: "dark",
      notifications_enabled: true,
      security_alerts: true,
      language: "en",
      ai_voice_enabled: false,
      email_notifications: true,
      reminder_preferences: "all",
    },
  });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setProfileError(null);
      setSettingsError(null);

      try {
        const [profileRes, settingsRes] = await Promise.all([
          apiClient.get<ProfileApiResponse>("/api/v1/auth/profile"),
          apiClient.get<SettingsApiResponse>("/api/v1/auth/settings"),
        ]);

        if (cancelled) return;

        profileForm.reset({
          ...profileRes.data,
          avatar_url: profileRes.data.avatar_url ?? "",
        });
        settingsForm.reset(settingsRes.data);
      } catch (error) {
        if (cancelled) return;
        const message = getErrorMessage(error);
        setProfileError(message);
        setSettingsError(message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [profileForm, settingsForm]);

  const isSavingProfile = profileForm.formState.isSubmitting;
  const isSavingSettings = settingsForm.formState.isSubmitting;

  const profileSubmitLabel = useMemo(
    () => (isSavingProfile ? "Saving profile..." : "Save profile"),
    [isSavingProfile],
  );
  const settingsSubmitLabel = useMemo(
    () => (isSavingSettings ? "Saving settings..." : "Save settings"),
    [isSavingSettings],
  );

  const onSubmitProfile = profileForm.handleSubmit(async (values) => {
    setProfileStatus(null);
    setProfileError(null);

    try {
      await apiClient.put("/api/v1/auth/profile", {
        ...values,
        avatar_url: values.avatar_url?.trim() ? values.avatar_url : null,
      });
      setProfileStatus("Profile saved.");
    } catch (error) {
      setProfileError(getErrorMessage(error));
    }
  });

  const onSubmitSettings = settingsForm.handleSubmit(async (values) => {
    setSettingsStatus(null);
    setSettingsError(null);

    try {
      await apiClient.put("/api/v1/auth/settings", values);
      setSettingsStatus("Settings saved.");
    } catch (error) {
      setSettingsError(getErrorMessage(error));
    }
  });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">Settings</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Manage your account profile and AI execution preferences.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl border-border/70 bg-background/60 backdrop-blur">
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={onSubmitProfile}>
              <Input placeholder="Name" disabled={loading || isSavingProfile} {...profileForm.register("name")} />
              <Input placeholder="Avatar URL" disabled={loading || isSavingProfile} {...profileForm.register("avatar_url")} />
              <Input placeholder="Role" disabled={loading || isSavingProfile} {...profileForm.register("role")} />
              <Input placeholder="Timezone" disabled={loading || isSavingProfile} {...profileForm.register("timezone")} />
              <Input
                placeholder="Working hours (e.g. 09:00-17:00)"
                disabled={loading || isSavingProfile}
                {...profileForm.register("working_hours")}
              />
              <Input
                placeholder="Focus time (e.g. 10:00-12:00)"
                disabled={loading || isSavingProfile}
                {...profileForm.register("focus_time")}
              />

              {profileError ? <p className="text-sm text-rose-300">{profileError}</p> : null}
              {profileStatus ? <p className="text-sm text-emerald-300">{profileStatus}</p> : null}

              <Button type="submit" disabled={loading || isSavingProfile}>
                {profileSubmitLabel}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 bg-background/60 backdrop-blur">
          <CardHeader>
            <CardTitle>Preferences</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={onSubmitSettings}>
              <Input placeholder="Theme (light|dark|system)" disabled={loading || isSavingSettings} {...settingsForm.register("theme")} />
              <Input
                placeholder="Language"
                disabled={loading || isSavingSettings}
                {...settingsForm.register("language")}
              />
              <Input
                placeholder="Reminder preferences (e.g. all, focus-only)"
                disabled={loading || isSavingSettings}
                {...settingsForm.register("reminder_preferences")}
              />

              <label className="flex items-center gap-3 text-sm text-muted-foreground">
                <input type="checkbox" disabled={loading || isSavingSettings} {...settingsForm.register("notifications_enabled")} />
                Notifications enabled
              </label>
              <label className="flex items-center gap-3 text-sm text-muted-foreground">
                <input type="checkbox" disabled={loading || isSavingSettings} {...settingsForm.register("security_alerts")} />
                Security alerts
              </label>
              <label className="flex items-center gap-3 text-sm text-muted-foreground">
                <input type="checkbox" disabled={loading || isSavingSettings} {...settingsForm.register("ai_voice_enabled")} />
                AI voice enabled
              </label>
              <label className="flex items-center gap-3 text-sm text-muted-foreground">
                <input type="checkbox" disabled={loading || isSavingSettings} {...settingsForm.register("email_notifications")} />
                Email notifications
              </label>

              {settingsError ? <p className="text-sm text-rose-300">{settingsError}</p> : null}
              {settingsStatus ? <p className="text-sm text-emerald-300">{settingsStatus}</p> : null}

              <Button type="submit" disabled={loading || isSavingSettings}>
                {settingsSubmitLabel}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
