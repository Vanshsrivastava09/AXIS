"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, RefreshCw, CheckCircle2, AlertCircle, Loader2, Eye, EyeOff, Lock } from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AxiosError } from "axios";
import { AuthShell } from "@/components/auth/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";

const resetPasswordSchema = z
  .object({
    email: z.string().email("Enter a valid email address"),
    otp: z.string().length(6, "Enter a 6-digit code"),
    newPassword: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Confirm your password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailFromQuery = searchParams?.get("email") || "";
  
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);
  
  const otpInputs = useRef<(HTMLInputElement | null)[]>([]);
  
  const setOTPInputRef = (index: number) => (el: HTMLInputElement | null) => {
    otpInputs.current[index] = el;
  };
  
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      email: emailFromQuery,
      otp: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const otpValue = watch("otp");
  const newPasswordValue = watch("newPassword");

  // Calculate password strength
  useEffect(() => {
    if (!newPasswordValue) {
      setPasswordStrength(0);
      return;
    }
    
    let strength = 0;
    if (newPasswordValue.length >= 8) strength += 1;
    if (newPasswordValue.length >= 12) strength += 1;
    if (/[a-z]/.test(newPasswordValue)) strength += 1;
    if (/[A-Z]/.test(newPasswordValue)) strength += 1;
    if (/[0-9]/.test(newPasswordValue)) strength += 1;
    if (/[^a-zA-Z0-9]/.test(newPasswordValue)) strength += 1;
    
    setPasswordStrength(Math.min(strength, 5));
  }, [newPasswordValue]);

  // Countdown timer
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [countdown]);

  // Handle OTP input
  const handleOTPChange = (index: number, value: string) => {
    if (value.length > 1) {
      const digits = value.slice(0, 6).split("");
      const newOTP = digits.join("");
      setValue("otp", newOTP.padEnd(6, "0").slice(0, 6));
      const nextIndex = Math.min(index + digits.length, 5);
      otpInputs.current[nextIndex]?.focus();
    } else {
      const newOTP = otpValue.split("");
      newOTP[index] = value;
      setValue("otp", newOTP.join(""));
      if (value && index < 5) {
        otpInputs.current[index + 1]?.focus();
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otpValue[index] && index > 0) {
      otpInputs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpInputs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpInputs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").slice(0, 6);
    if (/^\d+$/.test(pastedData)) {
      setValue("otp", pastedData.padEnd(6, "0").slice(0, 6));
      otpInputs.current[Math.min(pastedData.length, 5)]?.focus();
    }
  };

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const response = await apiClient.post("/api/v1/auth/reset-password", {
        email: values.email,
        otp_code: values.otp,
        new_password: values.newPassword,
      });
      
      setSuccessMessage(response.data.message ?? "Password reset successfully!");
      
      // Redirect to login after successful reset
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (error) {
      const axiosError = error as AxiosError<{ detail?: string }>;
      setErrorMessage(axiosError.response?.data?.detail ?? "Password reset failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (!canResend) return;
    
    setResending(true);
    setErrorMessage(null);
    
    try {
      const email = watch("email");
      const response = await apiClient.post("/api/v1/auth/resend-otp", {
        email,
      });
      
      setSuccessMessage(response.data.message ?? "New code sent!");
      setCountdown(60);
      setCanResend(false);
      
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (error) {
      const axiosError = error as AxiosError<{ detail?: string }>;
      setErrorMessage(axiosError.response?.data?.detail ?? "Failed to resend code.");
    } finally {
      setResending(false);
    }
  };

  const getStrengthColor = () => {
    if (passwordStrength <= 1) return "bg-rose-500";
    if (passwordStrength <= 2) return "bg-orange-500";
    if (passwordStrength <= 3) return "bg-yellow-500";
    if (passwordStrength <= 4) return "bg-emerald-400";
    return "bg-emerald-500";
  };

  const getStrengthLabel = () => {
    if (passwordStrength <= 1) return "Weak";
    if (passwordStrength <= 2) return "Fair";
    if (passwordStrength <= 3) return "Good";
    if (passwordStrength <= 4) return "Strong";
    return "Very Strong";
  };

  return (
    <AuthShell
      title="Reset your password"
      description="Enter the code sent to your email and create a new password"
      footer={
        <p className="text-sm text-muted-foreground text-center">
          Remembered your password?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <div className="space-y-6">
        <AnimatePresence mode="wait">
          {successMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {successMessage}
              </div>
            </motion.div>
          )}
          
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                {errorMessage}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="space-y-2">
            <label className="block text-sm font-medium">Email address</label>
            <Input
              type="email"
              placeholder="you@company.com"
              {...register("email")}
              disabled={loading}
            />
            {errors.email && (
              <p className="text-xs text-rose-300">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-medium">Reset code</label>
            <div className="flex gap-2">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <Input
                  key={index}
                  ref={setOTPInputRef(index)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  className="h-14 w-12 text-center text-2xl font-semibold"
                  value={otpValue[index] || ""}
                  onChange={(e) => handleOTPChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  onPaste={handlePaste}
                  disabled={loading}
                />
              ))}
            </div>
            {errors.otp && (
              <p className="text-xs text-rose-300">{errors.otp.message}</p>
            )}
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-medium">New password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Create a new password"
                className="pl-10 pr-10"
                {...register("newPassword")}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            
            {newPasswordValue && (
              <div className="space-y-2">
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className={`h-1 flex-1 rounded-full transition-colors ${
                        i < passwordStrength ? getStrengthColor() : "bg-muted"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Password strength: <span className="font-medium">{getStrengthLabel()}</span>
                </p>
              </div>
            )}
            
            {errors.newPassword && (
              <p className="text-xs text-rose-300">{errors.newPassword.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium">Confirm password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm your new password"
                className="pl-10 pr-10"
                {...register("confirmPassword")}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-rose-300">{errors.confirmPassword.message}</p>
            )}
          </div>

          <Button
            className="w-full"
            type="submit"
            disabled={loading || otpValue.length !== 6}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Resetting password...
              </>
            ) : (
              <>
                Reset password
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          {canResend ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResendOTP}
              disabled={resending}
              className="text-primary hover:text-primary/80"
            >
              {resending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Resend code
                </>
              )}
            </Button>
          ) : (
            <span>
              Resend code in <span className="font-semibold text-primary">{countdown}s</span>
            </span>
          )}
        </div>
      </div>
    </AuthShell>
  );
}
