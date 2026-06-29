import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background bg-hero-radial px-6">
      <section className="glass-panel max-w-xl rounded-[2rem] p-8 text-center">
        <p className="text-sm font-medium uppercase tracking-[0.35em] text-primary">
          404
        </p>
        <h1 className="mt-5 text-4xl font-semibold tracking-tight md:text-5xl">
          This route drifted off-mission.
        </h1>
        <p className="mt-4 text-muted-foreground">
          The page you’re looking for does not exist yet in this foundation.
        </p>
        <Button asChild className="mt-8">
          <Link href="/">Return home</Link>
        </Button>
      </section>
    </main>
  );
}
