import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getOrderForViewToken } from "@/server/services/orders";
import { getSettings } from "@/server/services/settings";
import { ClearCart } from "@/components/cart/clear-cart";
import { ButtonLink } from "@/components/ui/button";
import { CrownMark } from "@/components/ui/logo";
import { Reveal } from "@/components/motion/reveal";
import { formatZAR } from "@/lib/money";
import { ORDER_STATUS_LABELS, PROVINCE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Order received", robots: { index: false, follow: false } };

export default async function ConfirmationPage({ searchParams }: { searchParams: Promise<{ ref?: string; token?: string }> }) {
  const { ref, token } = await searchParams;
  const order = ref && token ? await getOrderForViewToken(ref, token) : null;
  if (!order) notFound();
  const settings = await getSettings();
  return (
    <div className="container-luxe max-w-3xl py-14 sm:py-20">
      <ClearCart />
      <Reveal onMount className="text-center">
        <CrownMark className="mx-auto h-12 w-16" />
        <p className="eyebrow mt-6">Order request received</p>
        <h1 className="mt-3 text-5xl">Thank you, {order.customerName.split(" ")[0]}</h1>
        <p className="mt-4 text-muted">Your order reference is</p>
        <p className="mt-2 inline-block border border-gold/50 bg-white px-6 py-3 font-mono text-2xl tracking-widest">{order.reference}</p>
        <p className="mt-3 text-xs text-muted">Placed {formatDate(order.createdAt, true)} · Status: {ORDER_STATUS_LABELS[order.status]}</p>
      </Reveal>

      <Reveal onMount delay={0.1} className="mt-10 border-l-4 border-gold bg-champagne/25 p-6">
        <h2 className="font-display text-2xl">Important: no payment has been made</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{settings.orderInstructions ?? "Our team will contact you to confirm availability, delivery and payment arrangements."} Please keep your reference number handy. We&apos;ve also sent a confirmation to <strong>{order.customerEmail}</strong>.</p>
      </Reveal>

      <Reveal onMount delay={0.15} className="mt-10 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-2xl">Order summary</h2>
        <ul className="mt-6 divide-y divide-sand">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-center gap-4 py-4">
              <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-cream">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="64px" className="object-cover" />}</div>
              <div className="flex-1">
                <p className="font-medium">{i.productName}</p>
                <p className="text-sm text-muted">{i.variantLabel} · Qty {i.quantity} · {formatZAR(i.unitPriceCents)} each</p>
              </div>
              <p className="tabular-nums">{formatZAR(i.lineTotalCents)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-sand pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatZAR(order.subtotalCents)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{order.deliveryFeeCents ? formatZAR(order.deliveryFeeCents) : "Free"}</dd></div>
          <div className="flex justify-between text-lg font-semibold"><dt>Total due on confirmation</dt><dd>{formatZAR(order.totalCents)}</dd></div>
        </dl>
        <div className="mt-8 grid gap-6 border-t border-sand pt-6 text-sm sm:grid-cols-2">
          <div>
            <h3 className="eyebrow mb-2">Delivery to</h3>
            <p>{order.customerName}<br />{order.addressLine1}{order.addressLine2 && <><br />{order.addressLine2}</>}<br />{order.suburb}, {order.city}<br />{PROVINCE_LABELS[order.province]}, {order.postalCode}</p>
          </div>
          <div>
            <h3 className="eyebrow mb-2">Contact</h3>
            <p>{order.customerEmail}<br />{order.customerPhone}</p>
          </div>
        </div>
      </Reveal>
      <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
        <ButtonLink href="/track" variant="outline">Track this order</ButtonLink>
        <ButtonLink href="/shop">Continue shopping</ButtonLink>
      </div>
    </div>
  );
}
