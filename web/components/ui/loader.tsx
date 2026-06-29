import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Loader({
  label = "Loading",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground",
        className,
      )}
    >
      <Loader2 className="size-3.5 animate-spin" />
      {label}
    </div>
  );
}
