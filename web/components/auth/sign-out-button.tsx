"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";

export function SignOutButton() {
  const router = useRouter();

  const handleSignOut = async () => {
    try {
      await apiClient.post("/api/v1/auth/logout");
      router.push("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      // Still redirect to login on error
      router.push("/login");
    }
  };

  return (
    <Button variant="outline" onClick={handleSignOut}>
      Sign out
    </Button>
  );
}
