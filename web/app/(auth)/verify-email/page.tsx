"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, RefreshCw, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AxiosError } from "axios";
import { AuthShell } from "@/components/auth/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";

const otpSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  otp: z.string().length(6, "Enter a 6-digit code"),
});

type OTPFormValues = z.infer<typeof otpSchema>;

export default function VerifyEmailPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailFromQuery = searchParams?.get("email") || "";
  
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  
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
  } = useForm<OTPFormValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: {
      email: emailFromQuery,
      otp: "",
    },
  });

  const otpValue = watch("otp");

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
      // Handle paste
      const digits = value.slice(0, 6).split("");
      const newOTP = digits.join("");
      setValue("otp", newOTP.padEnd(6, "0").slice(0, 6));
      
      // Focus the next input after the last filled digit
      const nextIndex = Math.min(index + digits.length, 5);
      otpInputs.current[nextIndex]?.focus();
    } else {
      // Handle single digit input
      const newOTP = otpValue.split("");
      newOTP[index] = value;
      setValue("otp", newOTP.join(""));
      
      // Auto-focus next input
      if (value && index < 5) {
        otpInputs.current[index + 1]?.focus();
      }
    }
  };

  // Handle key down for backspace and navigation
  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otpValue[index] && index > 0) {
      otpInputs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpInputs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpInputs.current[index + 1]?.focus();
    }
  };

  // Handle paste
  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").slice(0, 6);
    if (/^\d+$/.test(pastedData)) {
      setValue("otp", pastedData.padEnd(6, "0").slice(0, 6));
      otpInputs.current[Math.min(pastedData.length, 5)]?.focus();
    }
  };

  const onSubmit = async (values: OTPFormValues) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const response = await apiClient.post("/api/v1/auth/verify-email", {
        email: values.email,
        otp_code: values.otp,
      });
      
      setSuccessMessage(response.data.message ?? "Email verified successfully!");
      
      // Redirect to login after successful verification
      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch (error) {
      const axiosError = error as AxiosError<{ detail?: string }>;
      setErrorMessage(axiosError.response?.data?.detail ?? "Verification failed. Please try again.");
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
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (error) {
      const axiosError = error as AxiosError<{ detail?: string }>;
      setErrorMessage(axiosError.response?.data?.detail ?? "Failed to resend code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title="Verify your email"
      description="Enter the 6-digit code sent to your email address"
      footer={
        <p className="text-sm text-muted-foreground text-center">
          Already verified?{' '}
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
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
            <label className="block text-sm font-medium">Verification code</label>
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

          <Button
            className="w-full"
            type="submit"
            disabled={loading || otpValue.length !== 6}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : (
              <>
                Verify email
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
