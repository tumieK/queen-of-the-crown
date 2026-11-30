"use client";
import { keepValues } from "@/components/ui/keep-values";
import Image from "next/image";
import { useActionState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { trackOrderAction, type TrackState } from "../actions";
import { TextField, FormMessage } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { OrderTimeline } from "@/components/store/order-timeline";
import { formatZAR } from "@/lib/money";
import { ORDER_STATUS_LABELS, PROVINCE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export function TrackForm() {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackOrderAction, {});
  const o = state.order;
  return (
    <>
      <form action={action} onSubmit={keepValues(action)} className="mx-auto mt-10 grid max-w-xl gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <TextField label="Order reference" name="reference" required placeholder="QOC-…" autoCapitalize="characters" error={state.fields?.reference} maxLength={20} />
        <TextField label="Email" name="email" type="email" required autoComplete="email" error={state.fields?.email} maxLength={254} />
        <Button type="submit" loading={pending} className="h-[50px]">Track</Button>
      </form>
      <div className="mx-auto mt-6 max-w-xl"><FormMessage error={state.error} /></div>
      <AnimatePresence mode="wait">
        {o && (
          <motion.section key={o.reference} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-12 grid gap-10 bg-white p-6 shadow-sm sm:p-10 md:grid-cols-2" aria-label="Order status">
            <div>
              <p className="eyebrow">Order {o.reference}</p>
              <h2 className="mt-2 font-display text-3xl">{ORDER_STATUS_LABELS[o.status]}</h2>
              <p className="mt-1 text-sm text-muted">Placed {formatDate(o.createdAt)} · Delivering to {o.city}, {PROVINCE_LABELS[o.province]}</p>
              {o.trackingNumber && <p className="mt-3 text-sm">Courier: {o.courier ?? "—"} · Tracking no. <span className="font-mono">{o.trackingNumber}</span></p>}
              <div className="mt-8"><OrderTimeline status={o.status} history={o.history} /></div>
            </div>
            <div>
              <h3 className="eyebrow mb-4">Items</h3>
              <ul className="divide-y divide-sand">
                {o.items.map((i, idx) => (
                  <li key={idx} className="flex items-center gap-3 py-3 text-sm">
                    <div className="relative h-16 w-12 shrink-0 overflow-hidden bg-cream">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="48px" className="object-cover" />}</div>
                    <div className="flex-1"><p className="font-medium">{i.productName}</p><p className="text-xs text-muted">{i.variantLabel} × {i.quantity}</p></div>
                    <p className="tabular-nums">{formatZAR(i.lineTotalCents)}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-4 flex justify-between border-t border-sand pt-4 font-semibold"><span>Total</span><span>{formatZAR(o.totalCents)}</span></p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
