import dynamic from "next/dynamic";

const LandingPage = dynamic(() => import("@/features/landing/landing-page").then(mod => ({ default: mod.LandingPage })), {
  loading: () => (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
    </div>
  ),
  ssr: true,
});

export default function Page() {
  return <LandingPage />;
}
