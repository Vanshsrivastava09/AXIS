"use client";

import * as ToastPrimitive from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Toaster() {
  return (
    <ToastPrimitive.Provider swipeDirection="right">
      <ToastPrimitive.Viewport className="fixed bottom-4 right-4 z-[100] flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-3 outline-none" />
    </ToastPrimitive.Provider>
  );
}

export function Toast({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <ToastPrimitive.Root className="glass-panel rounded-2xl p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <ToastPrimitive.Title className="text-sm font-semibold">
            {title}
          </ToastPrimitive.Title>
          {description ? (
            <ToastPrimitive.Description className="mt-1 text-xs text-muted-foreground">
              {description}
            </ToastPrimitive.Description>
          ) : null}
        </div>
        <ToastPrimitive.Close asChild>
          <Button variant="ghost" size="icon">
            <X className="size-3.5" />
          </Button>
        </ToastPrimitive.Close>
      </div>
    </ToastPrimitive.Root>
  );
}
