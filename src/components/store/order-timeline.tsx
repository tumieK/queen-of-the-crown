"use client";
import { motion } from "motion/react";
import type { OrderStatus } from "@prisma/client";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { TRACKING_STEPS } from "@/lib/order-status";
import { cn, formatDate } from "@/lib/utils";

export function OrderTimeline({ status, history }: { status: OrderStatus; history: { toStatus: OrderStatus; createdAt: Date | string; note: string | null }[] }) {
  if (status === "CANCELLED") {
    const at = history.find((h) => h.toStatus === "CANCELLED");
    return (
      <div className="border border-danger/30 bg-danger/5 p-5 text-sm">
        <p className="font-semibold text-danger">This order was cancelled{at ? ` on ${formatDate(at.createdAt)}` : ""}.</p>
        {at?.note && <p className="mt-1 text-muted">{at.note}</p>}
      </div>
    );
  }
  const currentIdx = TRACKING_STEPS.indexOf(status);
  return (
    <ol className="relative space-y-0">
      {TRACKING_STEPS.map((step, i) => {
        const done = i <= currentIdx;
        const event = [...history].reverse().find((h) => h.toStatus === step);
        return (
          <motion.li key={step} className="relative flex gap-4 pb-8 last:pb-0" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}>
            {i < TRACKING_STEPS.length - 1 && (
              <span className="absolute left-[11px] top-6 h-full w-px bg-sand" aria-hidden="true">
                <motion.span className="block w-full bg-gold-deep" initial={{ height: 0 }} animate={{ height: i < currentIdx ? "100%" : 0 }} transition={{ delay: 0.3 + i * 0.12, duration: 0.5 }} />
              </span>
            )}
            <span className={cn("relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[0.6rem]", done ? "border-gold-deep bg-gold-deep text-white" : "border-sand bg-white")}>
              {done ? "✓" : ""}
              {i === currentIdx && <span className="absolute inset-0 animate-ping rounded-full bg-gold/40 motion-reduce:hidden" aria-hidden="true" />}
            </span>
            <div className="-mt-0.5">
              <p className={cn("font-medium", done ? "text-ink" : "text-muted")}>
                {ORDER_STATUS_LABELS[step]} {i === currentIdx && <span className="sr-only">(current status)</span>}
              </p>
              {event && <p className="text-xs text-muted">{formatDate(event.createdAt, true)}</p>}
              {event?.note && <p className="mt-1 text-sm text-muted">{event.note}</p>}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
