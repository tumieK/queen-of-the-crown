"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cart, useCart } from "@/components/cart/cart-store";
import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { Price, StockBadge } from "@/components/ui/misc";
import { cn, variantLabel } from "@/lib/utils";

export interface PurchasableVariant {
  id: string;
  sku: string;
  lengthInches: number | null;
  colour: string | null;
  bundleSize: number | null;
  label: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  available: number;
}

export function AddToCart({ product, variants }: { product: { name: string; slug: string; image: string | null; isAvailable: boolean }; variants: PurchasableVariant[] }) {
  const colours = useMemo(() => [...new Set(variants.map((v) => v.colour).filter(Boolean))] as string[], [variants]);
  const firstInStock = variants.find((v) => v.available > 0) ?? variants[0];
  const [colour, setColour] = useState<string | null>(firstInStock?.colour ?? null);
  const options = variants.filter((v) => colours.length <= 1 || v.colour === colour);
  const [selectedId, setSelectedId] = useState<string>(firstInStock?.id);
  const selected = options.find((v) => v.id === selectedId) ?? options.find((v) => v.available > 0) ?? options[0];
  const [qty, setQty] = useState(1);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const { lines } = useCart();
  const inBag = lines.find((l) => l.variantId === selected?.id)?.quantity ?? 0;
  const purchasable = product.isAvailable && !!selected && selected.available > 0;
  const remaining = selected ? Math.max(0, selected.available - inBag) : 0;

  if (!selected) return <p className="text-sm text-muted">This product is currently unavailable.</p>;

  const add = () => {
    const res = cart.add(
      { variantId: selected.id, name: product.name, slug: product.slug, image: product.image, label: variantLabel(selected), priceCents: selected.priceCents, maxAvailable: selected.available },
      Math.min(qty, remaining),
    );
    setFeedback(res.ok ? { ok: true, text: "Added to your bag" } : { ok: false, text: res.message ?? "Could not add to bag" });
    setQty(1);
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center gap-4">
        <Price cents={selected.priceCents} compareAt={selected.compareAtPriceCents} className="text-2xl" />
        <StockBadge available={product.isAvailable ? selected.available : 0} />
      </div>

      {colours.length > 1 && (
        <fieldset>
          <legend className="eyebrow mb-3">Colour: <span className="normal-case tracking-normal text-ink">{colour}</span></legend>
          <div className="flex flex-wrap gap-2">
            {colours.map((c) => (
              <button key={c} type="button" onClick={() => { setColour(c); setSelectedId(""); }} aria-pressed={c === colour} className={cn("border px-4 py-2 text-sm transition-all", c === colour ? "border-onyx bg-onyx text-ivory" : "border-sand hover:border-onyx")}>
                {c}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="eyebrow mb-3">
          {options.some((v) => v.lengthInches) ? "Length" : "Option"}: <span className="normal-case tracking-normal text-ink">{variantLabel(selected)}</span>
        </legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {options.map((v) => {
            const out = v.available <= 0;
            const label = v.lengthInches ? `${v.lengthInches}"` : variantLabel(v);
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => { setSelectedId(v.id); setQty(1); }}
                aria-pressed={v.id === selected.id}
                aria-label={`${variantLabel(v)}${out ? " — out of stock" : ""}`}
                className={cn(
                  "relative border py-3 text-sm font-medium transition-all duration-300",
                  v.id === selected.id ? "border-onyx bg-onyx text-ivory shadow-lg" : "border-sand bg-white hover:border-onyx",
                  out && "text-muted line-through decoration-1",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex gap-3">
        <QuantityStepper value={qty} max={Math.max(1, remaining)} onChange={(q) => setQty(Math.max(1, q))} label={product.name} size="md" />
        <motion.button
          type="button"
          onClick={add}
          disabled={!purchasable || remaining <= 0}
          whileTap={{ scale: 0.97 }}
          className="group relative flex-1 overflow-hidden bg-onyx py-4 text-xs font-semibold uppercase tracking-[0.22em] text-ivory transition-colors duration-300 hover:bg-plum disabled:cursor-not-allowed disabled:bg-muted/40"
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-gold/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" aria-hidden="true" />
          {!purchasable ? "Out of stock" : remaining <= 0 ? "Maximum in bag" : "Add to bag"}
        </motion.button>
      </div>
      {inBag > 0 && <p className="text-xs text-muted">{inBag} already in your bag{remaining > 0 ? ` · ${remaining} more available` : ""}</p>}
      <AnimatePresence>
        {feedback && (
          <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="status" className={cn("text-sm font-medium", feedback.ok ? "text-success" : "text-danger")}>
            {feedback.ok ? "✓ " : ""}{feedback.text}
          </motion.p>
        )}
      </AnimatePresence>
      <p className="text-[0.7rem] text-muted">SKU: <span className="font-mono">{selected.sku}</span></p>
    </div>
  );
}
