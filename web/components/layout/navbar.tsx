"use client";

import Link from "next/link";
import { Command, Menu, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useUiStore } from "@/stores/ui-store";

export function Navbar() {
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-glow">
            <Sparkles className="size-4" />
          </span>
          <span className="font-semibold tracking-[0.22em]">AXIS</span>
        </Link>
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <Link className="transition-colors hover:text-foreground" href="/dashboard">
            Dashboard
          </Link>
          <Link className="transition-colors hover:text-foreground" href="/settings">
            Settings
          </Link>
          <Link className="transition-colors hover:text-foreground" href="/login">
            Login
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="hidden h-9 items-center gap-2 px-3 text-xs text-muted-foreground md:inline-flex">
            <Command className="size-3.5" />
            Command
            <span className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px]">⌘K</span>
          </Button>
          <ThemeToggle />
          <Button asChild className="hidden sm:inline-flex">
            <Link href="/login">Enter AXIS</Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="md:hidden"
            onClick={toggleSidebar}
            aria-label="Open navigation"
          >
            <Menu className="size-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
