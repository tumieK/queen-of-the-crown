"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cart, useCart } from "./cart-store";
import { formatZAR } from "@/lib/money";
import { CloseIcon, BagIcon } from "@/components/store/icons";
import { ButtonLink } from "@/components/ui/button";
import { QuantityStepper } from "./quantity-stepper";

export function CartDrawer() {
  const { lines, drawerOpen, subtotalCents, count } = useCart();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cart.openDrawer(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  return (
    <AnimatePresence>
      {drawerOpen && (
        <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Shopping bag">
          <motion.div className="absolute inset-0 bg-onyx/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => cart.openDrawer(false)} />
          <motion.aside
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-ivory shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b border-sand px-6 py-5">
              <h2 className="font-display text-2xl">Your Bag <span className="text-base text-muted">({count})</span></h2>
              <button ref={closeRef} onClick={() => cart.openDrawer(false)} className="p-2" aria-label="Close bag">
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
                <BagIcon className="h-12 w-12 text-gold" />
                <p className="font-display text-2xl">Your bag is empty</p>
                <p className="text-sm text-muted">Discover luxury hair crafted for queens.</p>
                <ButtonLink href="/shop" onClick={() => cart.openDrawer(false)}>Shop now</ButtonLink>
              </div>
            ) : (
              <>
                <ul className="flex-1 divide-y divide-sand overflow-y-auto px-6">
                  <AnimatePresence initial={false}>
                    {lines.map((l) => (
                      <motion.li key={l.variantId} layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} className="flex gap-4 py-5">
                        <Link href={`/products/${l.slug}`} onClick={() => cart.openDrawer(false)} className="relative h-24 w-20 shrink-0 overflow-hidden bg-cream">
                          {l.image && <Image src={l.image} alt="" fill sizes="80px" className="object-cover" />}
                        </Link>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <Link href={`/products/${l.slug}`} onClick={() => cart.openDrawer(false)} className="truncate font-display text-lg leading-tight hover:text-gold-deep">{l.name}</Link>
                          <p className="text-xs text-muted">{l.label}</p>
                          <div className="mt-auto flex items-center justify-between pt-2">
                            <QuantityStepper value={l.quantity} max={l.maxAvailable} onChange={(q) => cart.setQuantity(l.variantId, q)} label={l.name} />
                            <span className="text-sm font-semibold tabular-nums">{formatZAR(l.priceCents * l.quantity)}</span>
                          </div>
                          <button onClick={() => cart.remove(l.variantId)} className="mt-1 self-start text-[0.65rem] uppercase tracking-widest text-muted underline-offset-4 hover:text-danger hover:underline">Remove</button>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
                <div className="space-y-4 border-t border-sand bg-white px-6 py-6">
                  <div className="flex items-center justify-between">
                    <span className="text-sm uppercase tracking-widest text-muted">Subtotal</span>
                    <span className="font-display text-2xl tabular-nums">{formatZAR(subtotalCents)}</span>
                  </div>
                  <p className="text-xs text-muted">Delivery calculated at checkout. No online payment is taken — we&apos;ll contact you to arrange payment.</p>
                  <div className="grid grid-cols-2 gap-3">
                    <ButtonLink href="/cart" variant="outline" onClick={() => cart.openDrawer(false)}>View bag</ButtonLink>
                    <ButtonLink href="/checkout" variant="gold" onClick={() => cart.openDrawer(false)}>Checkout</ButtonLink>
                  </div>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
