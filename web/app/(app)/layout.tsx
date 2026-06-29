import type { Metadata } from "next";
import { Sidebar } from "@/components/layout/sidebar";
import { AuthGuard } from "@/components/auth/auth-guard";
import { SessionSync } from "@/components/auth/session-sync";

export const metadata: Metadata = {
  title: {
    default: "Dashboard",
    template: "%s | AXIS",
  },
  description: "AXIS mission control for priorities, focus, and recovery.",
};

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-background">
        <Sidebar />
        <main id="main-content" className="lg:pl-72">
          <div className="mx-auto min-h-screen max-w-7xl px-5 py-6 sm:px-8">
            {children}
          </div>
        </main>
      </div>
    </AuthGuard>
  );
}
