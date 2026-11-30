import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function StatTile({ label, value, hint, href, tone = "default" }: { label: string; value: string | number; hint?: string; href?: string; tone?: "default" | "warning" | "dark" }) {
  const body = (
    <div className={cn("h-full rounded-xl border p-5 transition-all", tone === "dark" ? "border-onyx bg-onyx text-ivory" : "border-sand/80 bg-white", href && "hover:-translate-y-0.5 hover:shadow-md")}>
      <p className={cn("text-xs font-semibold uppercase tracking-[0.14em]", tone === "dark" ? "text-gold-light" : "text-muted")}>{label}</p>
      <p className="mt-2 font-display text-4xl tabular-nums">{value}</p>
      {hint && <p className={cn("mt-1 text-xs", tone === "dark" ? "text-ivory/60" : tone === "warning" ? "font-medium text-warning" : "text-muted")}>{hint}</p>}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "bg-amber-50 text-amber-800 ring-amber-200",
  CONFIRMED: "bg-sky-50 text-sky-800 ring-sky-200",
  PROCESSING: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  READY_FOR_DISPATCH: "bg-violet-50 text-violet-800 ring-violet-200",
  SHIPPED: "bg-teal-50 text-teal-800 ring-teal-200",
  DELIVERED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  CANCELLED: "bg-stone-100 text-stone-600 ring-stone-200",
};

/** Status always shown as text (never colour alone). */
export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", STATUS_STYLE[status])}>{ORDER_STATUS_LABELS[status]}</span>;
}

export function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "warn" | "bad" | "gold" }) {
  const t = { neutral: "bg-stone-100 text-stone-700", good: "bg-emerald-50 text-emerald-800", warn: "bg-amber-50 text-amber-800", bad: "bg-red-50 text-red-700", gold: "bg-champagne/50 text-gold-deep" }[tone];
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", t)}>{children}</span>;
}

export function AdminButton({ variant = "primary", className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) {
  const v = { primary: "bg-onyx text-ivory hover:bg-plum", secondary: "border border-sand bg-white hover:border-onyx", danger: "bg-danger text-white hover:bg-danger/90", ghost: "hover:bg-cream" }[variant];
  return <button className={cn("inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50", v, className)} {...props} />;
}

export function AdminLink({ variant = "primary", className, ...props }: React.ComponentProps<typeof Link> & { variant?: "primary" | "secondary" }) {
  const v = variant === "primary" ? "bg-onyx text-ivory hover:bg-plum" : "border border-sand bg-white hover:border-onyx";
  return <Link className={cn("inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors", v, className)} {...props} />;
}

export function Pagination({ page, pageCount, href }: { page: number; pageCount: number; href: (p: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted">Page {page} of {pageCount}</span>
      <div className="flex gap-2">
        {page > 1 && <Link className="rounded-md border border-sand bg-white px-3 py-1.5" href={href(page - 1)}>Previous</Link>}
        {page < pageCount && <Link className="rounded-md border border-sand bg-white px-3 py-1.5" href={href(page + 1)}>Next</Link>}
      </div>
    </nav>
  );
}

export function Notice({ kind, children }: { kind: "error" | "success" | "info"; children: React.ReactNode }) {
  const k = { error: "border-red-200 bg-red-50 text-red-800", success: "border-emerald-200 bg-emerald-50 text-emerald-800", info: "border-sand bg-cream/60 text-ink" }[kind];
  return <div role={kind === "error" ? "alert" : "status"} className={cn("rounded-md border px-4 py-3 text-sm", k)}>{children}</div>;
}
