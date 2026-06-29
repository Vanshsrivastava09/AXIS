"use client";

import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AxiosError } from "axios";
import { useRouter, useSearchParams } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient } from "@/lib/api/client";
import { env } from "@/lib/env";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must contain at least 8 characters"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const redirectTo = searchParams?.get("from") ?? "/dashboard";

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await apiClient.post("/api/v1/auth/login", values);
      console.log(response.data);

      setSuccessMessage(
        response.data?.message ?? "Login successful."
      );


      console.log("Redirecting to:", redirectTo);
      window.location.href = redirectTo;
    } catch (err) {
      const error = err as AxiosError<{ detail?: string }>;

      setErrorMessage(
        error.response?.data?.detail ??
          "Invalid email or password."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    setLoading(true);
    setErrorMessage(null);

    const redirect = encodeURIComponent(
      `${window.location.origin}/auth/verify?from=${encodeURIComponent(
        redirectTo
      )}&provider=google`
    );

    window.location.href =
      `${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/authorize` +
      `?provider=google&redirect_to=${redirect}`;
  };

  return (
    <AuthShell
      title="Welcome Back"
      description="Sign in to continue using AXIS."
      footer={
        <p className="text-sm text-muted-foreground text-center">
          Don't have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-primary hover:underline"
          >
            Create one
          </Link>
        </p>
      }
    >
      <div className="space-y-4">

        {successMessage && (
          <div className="rounded-xl border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-300">
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
            {errorMessage}
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          className="w-full gap-2"
          onClick={handleGoogle}
          disabled={loading}
        >
          <ArrowUpRight className="w-4 h-4" />
          Continue with Google
        </Button>

        <div className="relative py-2 text-center text-xs uppercase tracking-widest text-muted-foreground">
          <span className="absolute left-0 right-0 top-1/2 h-px bg-border" />
          <span className="relative bg-card px-3">
            or continue with email
          </span>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
        >
          <div>
            <label className="mb-2 block text-sm font-medium">
              Email
            </label>

            <Input
              type="email"
              placeholder="you@example.com"
              {...register("email")}
            />

            {errors.email && (
              <p className="mt-1 text-xs text-red-300">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Password
            </label>

            <Input
              type="password"
              placeholder="Enter your password"
              {...register("password")}
            />

            {errors.password && (
              <p className="mt-1 text-xs text-red-300">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            className="w-full"
            type="submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}

            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Forgot your password?{" "}
          <Link
            href="/forgot-password"
            className="font-semibold text-primary hover:underline"
          >
            Reset Password
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}