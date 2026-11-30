"use client";
import { MAX_QTY_PER_LINE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function QuantityStepper({ value, max, onChange, label, size = "sm" }: { value: number; max: number; onChange: (v: number) => void; label: string; size?: "sm" | "md" }) {
  const limit = Math.min(max, MAX_QTY_PER_LINE);
  const btn = cn("flex items-center justify-center transition-colors hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent", size === "sm" ? "h-8 w-8" : "h-12 w-12");
  return (
    <div className="inline-flex items-center border border-sand bg-white" role="group" aria-label={`Quantity for ${label}`}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Decrease quantity">−</button>
      <span className={cn("min-w-8 text-center text-sm font-semibold tabular-nums", size === "md" && "min-w-12")} aria-live="polite">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= limit} aria-label="Increase quantity">+</button>
    </div>
  );
}
