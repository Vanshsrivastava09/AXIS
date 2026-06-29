"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseClient } from "@/lib/supabase-client";

export default function VerifyPage() {
  const router = useRouter();

  useEffect(() => {
    const verify = async () => {
      const supabase = createSupabaseClient();

      await supabase.auth.exchangeCodeForSession(
        window.location.href
      );

      router.replace("/dashboard");
    };

    verify();
  }, [router]);

  return (
    <div className="flex h-screen items-center justify-center">
      Verifying your email...
    </div>
  );
}