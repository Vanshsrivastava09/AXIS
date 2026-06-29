import { Loader } from "@/components/ui/loader";

export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <Loader label="Loading AXIS" />
    </div>
  );
}
