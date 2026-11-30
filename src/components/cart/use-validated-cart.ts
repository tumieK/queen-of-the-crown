"use client";
import { useEffect, useState } from "react";
import { cart, useCart } from "./cart-store";

export interface Totals {
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  freeDeliveryThresholdCents: number | null;
}
export type Issue = { variantId: string; message: string };

/** Fetches server-truth prices/stock for the cart and reconciles the local snapshot. */
export function useValidatedCart() {
  const state = useCart();
  const [totals, setTotals] = useState<Totals | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  // Notices about quantities we corrected stay visible (re-validation after clamping would otherwise clear them).
  const [adjusted, setAdjusted] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const key = state.lines.map((l) => `${l.variantId}:${l.quantity}`).join(",");

  useEffect(() => {
    if (!state.ready) return;
    if (state.lines.length === 0) {
      setTotals({ subtotalCents: 0, deliveryFeeCents: 0, totalCents: 0, freeDeliveryThresholdCents: null });
      setIssues([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    fetch("/api/cart/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: state.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })) }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((data) => {
        const found: Issue[] = [];
        for (const l of data.lines as Array<{ variantId: string; unavailable: boolean; available?: number; quantity: number; priceCents?: number }>) {
          if (l.unavailable) found.push({ variantId: l.variantId, message: "No longer available — please remove it." });
          else if ((l.available ?? 0) <= 0) found.push({ variantId: l.variantId, message: "Out of stock — please remove it." });
          else if (l.quantity > (l.available ?? 0)) found.push({ variantId: l.variantId, message: `Only ${l.available} available — quantity adjusted.` });
        }
        cart.reconcile(data.lines);
        // Clamp quantities to what's available
        const clamped = found.filter((i) => /quantity adjusted/.test(i.message));
        if (clamped.length) setAdjusted((prev) => [...prev.filter((p) => !clamped.some((c) => c.variantId === p.variantId)), ...clamped]);
        for (const l of data.lines) if (!l.unavailable && l.available > 0 && l.quantity > l.available) cart.setQuantity(l.variantId, l.available);
        setIssues(found);
        setTotals({ subtotalCents: data.subtotalCents, deliveryFeeCents: data.deliveryFeeCents, totalCents: data.totalCents, freeDeliveryThresholdCents: data.freeDeliveryThresholdCents });
        setLoading(false);
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, state.ready]);

  const blocked = issues.some((i) => /remove/.test(i.message));
  const visible = [...issues, ...adjusted.filter((a) => !issues.some((i) => i.variantId === a.variantId) && state.lines.some((l) => l.variantId === a.variantId))];
  return { ...state, totals, issues: visible, loading, blocked };
}
