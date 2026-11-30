import { cn } from "@/lib/utils";
import { formatZAR } from "@/lib/money";
import { CrownMark } from "./logo";

export function Price({ cents, compareAt, className, from }: { cents: number; compareAt?: number | null; className?: string; from?: boolean }) {
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      {from && <span className="text-xs uppercase tracking-widest text-muted">From</span>}
      <span className="font-semibold tabular-nums">{formatZAR(cents)}</span>
      {compareAt && compareAt > cents && (
        <s className="text-sm text-muted tabular-nums" aria-label={`was ${formatZAR(compareAt)}`}>
          {formatZAR(compareAt)}
        </s>
      )}
    </span>
  );
}

export function StockBadge({ available, className }: { available: number; className?: string }) {
  const state = available <= 0 ? "out" : available <= 3 ? "low" : "in";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.14em]",
        state === "out" ? "text-danger" : state === "low" ? "text-warning" : "text-success",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", state === "out" ? "bg-danger" : state === "low" ? "bg-warning animate-pulse" : "bg-success")} aria-hidden="true" />
      {state === "out" ? "Out of stock" : state === "low" ? `Only ${available} left` : "In stock"}
    </span>
  );
}

export function CrownLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24" role="status" aria-live="polite">
      <CrownMark className="h-10 w-14 animate-crown" />
      <span className="eyebrow">{label}…</span>
      <div className="h-px w-32 overflow-hidden bg-sand">
        <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-gold to-transparent shimmer-gold" style={{ backgroundSize: "200% 100%" }} />
      </div>
    </div>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, align = "center", light = false }: { eyebrow?: string; title: string; subtitle?: string; align?: "center" | "left"; light?: boolean }) {
  return (
    <div className={cn("mb-10 max-w-2xl sm:mb-14", align === "center" ? "mx-auto text-center" : "")}>
      {eyebrow && <p className={cn("eyebrow mb-3", light && "text-gold-light")}>{eyebrow}</p>}
      <h2 className={cn("text-4xl leading-tight sm:text-5xl", light ? "text-ivory" : "text-onyx")}>{title}</h2>
      {subtitle && <p className={cn("mt-4 text-base leading-relaxed", light ? "text-ivory/70" : "text-muted")}>{subtitle}</p>}
    </div>
  );
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex gap-0.5 text-gold" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20" className={cn("h-4 w-4", i < rating ? "fill-current" : "fill-sand")} aria-hidden="true">
          <path d="M10 1.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 15l-5.4 3 1.2-6L1.3 7.8l6.1-.7z" />
        </svg>
      ))}
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 border border-dashed border-sand px-6 py-16 text-center">
      <CrownMark className="h-8 w-12 opacity-70" />
      <h3 className="text-2xl">{title}</h3>
      {children}
    </div>
  );
}
