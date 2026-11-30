import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { OrderTimeline } from "@/components/store/order-timeline";
import { formatZAR } from "@/lib/money";
import { PROVINCE_LABELS, ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

export default async function AccountOrderPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const user = await requireUser(`/account/orders/${reference}`);
  // Ownership check in the query itself (prevents IDOR).
  const order = await prisma.order.findFirst({
    where: { reference, userId: user.id },
    include: { items: true, history: { orderBy: { createdAt: "asc" }, select: { toStatus: true, createdAt: true, note: true } } },
  });
  if (!order) notFound();
  return (
    <div className="container-luxe max-w-4xl py-12 sm:py-16">
      <Link href="/account" className="text-xs uppercase tracking-[0.2em] text-muted hover:text-ink">← My account</Link>
      <h1 className="mt-4 text-4xl">Order <span className="font-mono text-3xl">{order.reference}</span></h1>
      <p className="mt-2 text-sm text-muted">Placed {formatDate(order.createdAt, true)} · {ORDER_STATUS_LABELS[order.status]}</p>
      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div className="bg-white p-6 shadow-sm">
          <h2 className="eyebrow mb-6">Progress</h2>
          <OrderTimeline status={order.status} history={order.history} />
          {order.trackingNumber && <p className="mt-6 text-sm">Courier: {order.courier} · <span className="font-mono">{order.trackingNumber}</span></p>}
        </div>
        <div className="bg-white p-6 shadow-sm">
          <h2 className="eyebrow mb-4">Items</h2>
          <ul className="divide-y divide-sand">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3 text-sm">
                <div className="relative h-16 w-12 shrink-0 overflow-hidden bg-cream">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="48px" className="object-cover" />}</div>
                <div className="flex-1"><p className="font-medium">{i.productName}</p><p className="text-xs text-muted">{i.variantLabel} × {i.quantity}</p></div>
                <p className="tabular-nums">{formatZAR(i.lineTotalCents)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-sand pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatZAR(order.subtotalCents)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{order.deliveryFeeCents ? formatZAR(order.deliveryFeeCents) : "Free"}</dd></div>
            <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatZAR(order.totalCents)}</dd></div>
          </dl>
          <p className="mt-6 text-sm"><span className="eyebrow block mb-1">Delivery</span>{order.addressLine1}{order.addressLine2 ? `, ${order.addressLine2}` : ""}, {order.suburb}, {order.city}, {PROVINCE_LABELS[order.province]} {order.postalCode}</p>
        </div>
      </div>
    </div>
  );
}
