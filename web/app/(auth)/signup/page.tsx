"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AxiosError } from "axios";
import { AuthShell } from "@/components/auth/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";

const signupSchema = z
  .object({
    email: z.string().email("Enter a valid email address"),
    password: z.string().min(8, "Password must contain at least 8 characters"),
    confirmPassword: z.string().min(8, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type SignupFormValues = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const handleGoogle = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      window.location.href = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(
        `${window.location.origin}/auth/verify?provider=google`,
      )}`;
    } catch {
      setErrorMessage("Unable to start Google signup.");
      setLoading(false);
    }
  };

const onSubmit = async (values: SignupFormValues) => {
  setErrorMessage(null);
  setSuccessMessage(null);
  setLoading(true);

  try {
    await apiClient.post("/api/v1/auth/signup", {
      email: values.email,
      password: values.password,
    });

    setSuccessMessage(
      "🎉 Account created successfully! Please check your email and click the verification link to activate your account."
    );

    // Redirect to login after a few seconds
    setTimeout(() => {
      router.push("/login");
    }, 5000);
  } catch (error) {
    const axiosError = error as AxiosError<{ detail?: string }>;
    setErrorMessage(
      axiosError.response?.data?.detail ??
        "Unable to create account."
    );
  } finally {
    setLoading(false);
  }
};

  return (
    <AuthShell
      title="Create your AXIS account"
      description="Register with email or continue with Google. Passwords are validated and kept secure."
      footer={
        <p className="text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <div className="space-y-4">
        {successMessage ? (
          <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-200">
            {successMessage}
          </div>
        ) : null}
        {errorMessage ? (
          <div className="rounded-3xl border border-rose-500/20 bg-rose-500/5 p-4 text-sm text-rose-200">
            {errorMessage}
          </div>
        ) : null}
      </div>
      <div className="space-y-4">
        <Button
          type="button"
          variant="outline"
          className="w-full justify-center gap-2"
          onClick={handleGoogle}
          disabled={loading}
        >
          <ArrowUpRight className="size-4" />
          Continue with Google
        </Button>
        <div className="relative py-2 text-center text-xs uppercase tracking-[0.32em] text-muted-foreground">
          <span className="absolute inset-x-0 top-1/2 h-px bg-border"></span>
          <span className="relative bg-card px-3">or sign up with email</span>
        </div>
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-2">
            <label className="block text-sm font-medium">Email</label>
            <Input type="email" placeholder="you@company.com" {...register("email")} />
            {errors.email ? (
              <p className="text-xs text-rose-300">{errors.email.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium">Password</label>
            <Input type="password" placeholder="Create a password" {...register("password")} />
            {errors.password ? (
              <p className="text-xs text-rose-300">{errors.password.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium">Confirm password</label>
            <Input type="password" placeholder="Repeat password" {...register("confirmPassword")} />
            {errors.confirmPassword ? (
              <p className="text-xs text-rose-300">{errors.confirmPassword.message}</p>
            ) : null}
          </div>
          <Button className="w-full" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
            <ArrowRight className="size-4" />
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
