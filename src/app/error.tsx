"use client";
import { CrownMark } from "@/components/ui/logo";
// Shows a generic message only — technical details are never exposed to users.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="flex min-h-[70vh] flex-col items-center justify-center gap-5 px-6 text-center">
      <CrownMark className="h-10 w-14" />
      <h1 className="text-4xl">Something went wrong</h1>
      <p className="max-w-md text-muted">Please try again. If the problem continues, contact us and we&apos;ll be happy to help.</p>
      <button onClick={reset} className="bg-onyx px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-ivory">Try again</button>
    </main>
  );
}
