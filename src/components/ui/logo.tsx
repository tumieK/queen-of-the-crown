import Link from "next/link";
import { cn } from "@/lib/utils";

export function CrownMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" aria-hidden="true" className={cn("h-6 w-9", className)} fill="none">
      <defs>
        <linearGradient id="crown-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3dca8" />
          <stop offset="0.5" stopColor="#c6a26b" />
          <stop offset="1" stopColor="#8a6a35" />
        </linearGradient>
      </defs>
      <path d="M4 24 L7 6 L16 16 L24 2 L32 16 L41 6 L44 24 Z" stroke="url(#crown-g)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M4 29 H44" stroke="url(#crown-g)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="24" cy="2.5" r="1.6" fill="#c6a26b" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" aria-label="Queen of the Crown — home" className={cn("group inline-flex flex-col items-center leading-none", className)}>
      <CrownMark className="mb-1 h-4 w-7 transition-transform duration-500 ease-[var(--ease-luxe)] group-hover:-translate-y-0.5" />
      <span className={cn("whitespace-nowrap font-display text-[1.05rem] font-semibold tracking-[0.12em] min-[400px]:text-[1.2rem] sm:text-2xl sm:tracking-[0.22em]", light ? "text-ivory" : "text-onyx")}>
        QUEEN <span className="font-medium italic tracking-[0.04em] text-gold-deep sm:tracking-[0.08em]">of the</span> CROWN
      </span>
    </Link>
  );
}
