"use client";
import { keepValues } from "@/components/ui/keep-values";
import Image from "next/image";
import { useActionState } from "react";
import { placeOrderAction, type ActionState } from "@/app/(store)/actions";
import { useValidatedCart } from "./use-validated-cart";
import { TextField, SelectField, TextAreaField, FormMessage } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { CrownLoader, EmptyState } from "@/components/ui/misc";
import { PROVINCES, PROVINCE_LABELS } from "@/lib/constants";
import { formatZAR } from "@/lib/money";

type Defaults = Record<"fullName" | "email" | "phone" | "addressLine1" | "addressLine2" | "suburb" | "city" | "province" | "postalCode", string>;

export function CheckoutForm({ defaults }: { defaults: Defaults }) {
  const { lines, ready, totals, loading, blocked, issues } = useValidatedCart();
  const [state, action, pending] = useActionState<ActionState, FormData>(placeOrderAction, {});
  const f = state.fields ?? {};

  if (!ready) return <CrownLoader label="Preparing checkout" />;
  if (lines.length === 0)
    return (
      <EmptyState title="Your bag is empty">
        <ButtonLink href="/shop">Shop the collection</ButtonLink>
      </EmptyState>
    );

  const items = JSON.stringify(lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })));

  return (
    <form action={action} onSubmit={keepValues(action)} className="grid gap-12 lg:grid-cols-[1fr_26rem]" noValidate>
      <input type="hidden" name="items" value={items} />
      <div className="space-y-10">
        <FormMessage error={state.error} />
        <fieldset className="space-y-5">
          <legend className="mb-5 font-display text-2xl">1. Your details</legend>
          <TextField label="Full name" name="fullName" autoComplete="name" required defaultValue={defaults.fullName} error={f.fullName} maxLength={120} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Email address" name="email" type="email" autoComplete="email" required defaultValue={defaults.email} error={f.email} maxLength={254} />
            <TextField label="Contact number" name="phone" type="tel" autoComplete="tel" inputMode="tel" required placeholder="e.g. 082 123 4567" defaultValue={defaults.phone} error={f.phone} maxLength={20} />
          </div>
        </fieldset>
        <fieldset className="space-y-5">
          <legend className="mb-5 font-display text-2xl">2. Delivery address</legend>
          <TextField label="Street address" name="addressLine1" autoComplete="address-line1" required defaultValue={defaults.addressLine1} error={f.addressLine1} maxLength={200} />
          <TextField label="Apartment, complex, unit (optional)" name="addressLine2" autoComplete="address-line2" defaultValue={defaults.addressLine2} error={f.addressLine2} maxLength={200} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Suburb" name="suburb" autoComplete="address-level3" required defaultValue={defaults.suburb} error={f.suburb} maxLength={100} />
            <TextField label="City / town" name="city" autoComplete="address-level2" required defaultValue={defaults.city} error={f.city} maxLength={100} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField label="Province" name="province" required defaultValue={defaults.province} error={f.province}>
              <option value="">Select province</option>
              {PROVINCES.map((p) => (<option key={p} value={p}>{PROVINCE_LABELS[p]}</option>))}
            </SelectField>
            <TextField label="Postal code" name="postalCode" autoComplete="postal-code" inputMode="numeric" pattern="\d{4}" required defaultValue={defaults.postalCode} error={f.postalCode} maxLength={4} />
          </div>
        </fieldset>
        <fieldset className="space-y-5">
          <legend className="mb-5 font-display text-2xl">3. Order notes</legend>
          <TextAreaField label="Additional notes (optional)" name="notes" rows={4} maxLength={1000} placeholder="Delivery instructions, preferred contact time, styling questions…" error={f.notes} />
        </fieldset>
        <div className="border border-gold/40 bg-champagne/20 p-5">
          <h2 className="font-display text-xl">No online payment required</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Submitting this form sends an <strong>order request</strong>. <strong>No payment is taken and no card or banking details are collected.</strong> We reserve your items and our team will contact you to confirm availability, delivery and payment arrangements. Your order is only processed once confirmed.
          </p>
          <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="acceptTerms" required className="mt-1 h-4 w-4 accent-gold-deep" aria-invalid={f.acceptTerms ? true : undefined} />
            <span>I understand that this is an order request and that payment will be arranged after the store confirms my order. I agree to the <a href="/terms" target="_blank" className="underline">terms of sale</a> and <a href="/privacy" target="_blank" className="underline">privacy policy</a>.</span>
          </label>
          {f.acceptTerms && <p className="mt-2 text-xs text-danger" role="alert">{f.acceptTerms}</p>}
        </div>
      </div>

      <aside className="h-fit space-y-5 bg-white p-6 shadow-[0_20px_60px_-30px_rgba(18,13,16,0.25)] lg:sticky lg:top-28" aria-label="Order summary">
        <h2 className="font-display text-2xl">Your order</h2>
        <ul className="max-h-80 space-y-4 overflow-y-auto">
          {lines.map((l) => (
            <li key={l.variantId} className="flex gap-3">
              <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-cream">
                {l.image && <Image src={l.image} alt="" fill sizes="64px" className="object-cover" />}
                <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center bg-onyx px-1 text-[0.6rem] text-ivory">{l.quantity}</span>
              </div>
              <div className="flex-1 text-sm">
                <p className="font-medium leading-tight">{l.name}</p>
                <p className="text-xs text-muted">{l.label}</p>
                {issues.find((i) => i.variantId === l.variantId) && <p className="text-xs text-danger">{issues.find((i) => i.variantId === l.variantId)!.message}</p>}
              </div>
              <p className="text-sm tabular-nums">{formatZAR(l.priceCents * l.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className={`space-y-2 border-t border-sand pt-4 text-sm ${loading ? "opacity-50" : ""}`}>
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{totals ? formatZAR(totals.subtotalCents) : "—"}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd className="tabular-nums">{totals ? (totals.deliveryFeeCents ? formatZAR(totals.deliveryFeeCents) : "Free") : "—"}</dd></div>
          <div className="flex justify-between border-t border-sand pt-3 text-lg font-semibold"><dt>Order total</dt><dd className="tabular-nums">{totals ? formatZAR(totals.totalCents) : "—"}</dd></div>
        </dl>
        <p className="text-xs text-muted">Amount due on confirmation. Final prices are verified by our system when you submit.</p>
        <Button type="submit" variant="gold" size="lg" className="w-full" loading={pending} disabled={blocked || loading}>
          {pending ? "Submitting…" : "Submit order request"}
        </Button>
      </aside>
    </form>
  );
}
