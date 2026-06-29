import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="grid min-h-screen gap-10 bg-background px-6 py-12 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="hidden overflow-hidden bg-hero-radial p-8 lg:block">
        <div className="glass-panel flex h-full flex-col justify-between rounded-[2rem] p-8">
          <div className="space-y-8">
            <Link href="/" className="text-sm font-semibold uppercase tracking-[0.35em] text-primary">
              AXIS
            </Link>
            <div>
              <p className="max-w-md text-4xl font-semibold leading-tight tracking-tight text-foreground">
                Your operating system for intent, attention, and execution.
              </p>
              <p className="mt-4 max-w-sm text-sm text-muted-foreground">
                Premium authentication flows, animated cards, and intentional dark UI, built with Supabase and Next.js.
              </p>
            </div>
          </div>
          <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-6 shadow-[0_30px_120px_rgba(14,165,233,0.08)]">
            <p className="text-sm text-muted-foreground">Glassmorphism, responsive layout, and smooth motion are ready for your product.</p>
            <div className="mt-4 flex items-center gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                ✦
              </span>
              <div>
                <p className="text-sm font-medium">Premium access</p>
                <p className="text-xs text-muted-foreground">Sign up or log in with your preferred account.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          <Card className="overflow-hidden">
            <CardHeader className="space-y-3 pb-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <CardTitle>{title}</CardTitle>
                  <p className="text-sm text-muted-foreground">{description}</p>
                </div>
                <Button size="icon" variant="ghost" asChild>
                  <Link href="/">✦</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">{children}</CardContent>
            {footer ? <div className="border-t border-border px-6 py-4">{footer}</div> : null}
          </Card>
        </motion.div>
      </section>
    </main>
  );
}
