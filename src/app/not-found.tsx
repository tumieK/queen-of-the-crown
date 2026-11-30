import Link from "next/link";
import { CrownMark } from "@/components/ui/logo";
export default function NotFound() {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-br from-onyx via-plum-deep to-plum px-6 text-center text-ivory">
      <CrownMark className="h-12 w-16" />
      <p className="eyebrow text-gold-light">404</p>
      <h1 className="text-5xl">This page has lost its crown</h1>
      <p className="max-w-md text-ivory/70">The page you&apos;re looking for doesn&apos;t exist or may have moved.</p>
      <div className="flex gap-3">
        <Link href="/" className="border border-ivory/60 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] hover:bg-ivory hover:text-onyx">Home</Link>
        <Link href="/shop" className="bg-gold px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-onyx">Shop</Link>
      </div>
    </main>
  );
}
