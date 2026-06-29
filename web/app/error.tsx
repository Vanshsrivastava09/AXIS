"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-md rounded-[2rem] border border-border bg-card p-8 text-center shadow-2xl">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
          <AlertTriangle className="size-6" />
        </div>
        <h2 className="mt-6 text-2xl font-semibold">Something went wrong</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          AXIS hit an unexpected error while loading this experience. Please try again.
        </p>
        <Button className="mt-8" onClick={() => reset()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
