import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-graphite-950 px-6 text-center text-white">
      <p className="label-mono text-signal-500">Error 404</p>
      <h1 className="mt-3 font-display text-3xl font-extrabold">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-neutral-300">The page you requested does not exist or has moved.</p>
      <Button asChild className="mt-6">
        <Link href="/">Back to home</Link>
      </Button>
    </div>
  );
}
