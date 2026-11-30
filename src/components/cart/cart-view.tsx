"use client";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { cart } from "./cart-store";
import { useValidatedCart } from "./use-validated-cart";
import { QuantityStepper } from "./quantity-stepper";
import { formatZAR } from "@/lib/money";
import { ButtonLink } from "@/components/ui/button";
import { CrownLoader, EmptyState } from "@/components/ui/misc";

export function CartView() {
  const { lines, ready, totals, issues, loading, blocked } = useValidatedCart();
  if (!ready) return <CrownLoader label="Opening your bag" />;
  if (lines.length === 0)
    return (
      <EmptyState title="Your bag is empty">
        <p className="text-sm text-muted">Find your perfect texture and length.</p>
        <ButtonLink href="/shop">Continue shopping</ButtonLink>
      </EmptyState>
    );
  const issueFor = (id: string) => issues.find((i) => i.variantId === id)?.message;
  const toFree = totals?.freeDeliveryThresholdCents && totals.deliveryFeeCents > 0 ? totals.freeDeliveryThresholdCents - totals.subtotalCents : 0;

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_24rem]">
      <ul className="divide-y divide-sand border-y border-sand">
        <AnimatePresence initial={false}>
          {lines.map((l) => (
            <motion.li key={l.variantId} layout exit={{ opacity: 0, x: -40 }} className="flex gap-5 py-6">
              <Link href={`/products/${l.slug}`} className="relative h-32 w-26 shrink-0 overflow-hidden bg-cream sm:h-40 sm:w-32">
                {l.image && <Image src={l.image} alt="" fill sizes="128px" className="object-cover" />}
              </Link>
              <div className="flex flex-1 flex-col gap-1">
                <div className="flex justify-between gap-4">
                  <Link href={`/products/${l.slug}`} className="font-display text-xl hover:text-gold-deep sm:text-2xl">{l.name}</Link>
                  <p className="font-semibold tabular-nums">{formatZAR(l.priceCents * l.quantity)}</p>
                </div>
                <p className="text-sm text-muted">{l.label} · {formatZAR(l.priceCents)} each</p>
                {issueFor(l.variantId) && <p className="text-sm font-medium text-danger" role="alert">{issueFor(l.variantId)}</p>}
                <div className="mt-auto flex items-center gap-6 pt-3">
                  {l.maxAvailable > 0 && <QuantityStepper value={l.quantity} max={l.maxAvailable} onChange={(q) => cart.setQuantity(l.variantId, q)} label={l.name} />}
                  <button onClick={() => cart.remove(l.variantId)} className="text-xs uppercase tracking-widest text-muted underline-offset-4 hover:text-danger hover:underline">Remove</button>
                </div>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <aside className="h-fit space-y-4 bg-white p-6 shadow-[0_20px_60px_-30px_rgba(18,13,16,0.25)] lg:sticky lg:top-28" aria-label="Order summary">
        <h2 className="font-display text-2xl">Summary</h2>
        <dl className={`space-y-3 text-sm transition-opacity ${loading ? "opacity-50" : ""}`}>
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{totals ? formatZAR(totals.subtotalCents) : "—"}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Estimated delivery</dt><dd className="tabular-nums">{totals ? (totals.deliveryFeeCents ? formatZAR(totals.deliveryFeeCents) : "Free") : "—"}</dd></div>
          {toFree > 0 && <p className="bg-cream px-3 py-2 text-xs">Add {formatZAR(toFree)} more for free delivery ✦</p>}
          <div className="divider-gold" />
          <div className="flex justify-between text-base font-semibold"><dt>Order total</dt><dd className="tabular-nums">{totals ? formatZAR(totals.totalCents) : "—"}</dd></div>
        </dl>
        <p className="text-xs leading-relaxed text-muted">No payment is taken online. Submitting your order sends a request — our team will contact you to confirm and arrange payment.</p>
        {blocked ? (
          <p className="text-sm text-danger">Please remove unavailable items to continue.</p>
        ) : (
          <ButtonLink href="/checkout" variant="gold" size="lg" className="w-full">Proceed to checkout</ButtonLink>
        )}
        <Link href="/shop" className="block text-center text-xs uppercase tracking-widest text-muted hover:text-ink">Continue shopping</Link>
      </aside>
    </div>
  );
}
