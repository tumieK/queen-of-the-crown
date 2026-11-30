import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/rbac";
import { getOrderForAdmin } from "@/server/services/orders";
import { PageHeader } from "@/components/admin/admin-shell";
import { StatusBadge, Pill } from "@/components/admin/ui";
import { OrderStatusForm, OrderNoteForm } from "@/components/admin/order-forms";
import { ORDER_TRANSITIONS } from "@/lib/order-status";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, PROVINCE_LABELS } from "@/lib/constants";
import { formatZAR } from "@/lib/money";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff("orders:read");
  const { id } = await params;
  const o = await getOrderForAdmin(actor, id);
  if (!o) notFound();
  const next = ORDER_TRANSITIONS[o.status];
  return (
    <>
      <Link href="/admin/orders" className="text-sm text-muted hover:text-ink">← All orders</Link>
      <PageHeader title={o.reference} description={`Placed ${formatDate(o.createdAt, true)}`} actions={<StatusBadge status={o.status} />} />
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <section className="admin-card">
            <h2 className="mb-3 font-display text-xl">Items</h2>
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr><th className="pb-2">Product</th><th className="pb-2">SKU</th><th className="pb-2 text-right">Unit</th><th className="pb-2 text-right">Qty</th><th className="pb-2 text-right">Total</th></tr></thead>
              <tbody className="divide-y divide-sand">
                {o.items.map((i) => (
                  <tr key={i.id}>
                    <td className="py-2">{i.productId ? <Link className="underline-offset-2 hover:underline" href={`/admin/products/${i.productId}`}>{i.productName}</Link> : i.productName}<p className="text-xs text-muted">{i.variantLabel}</p></td>
                    <td className="py-2 font-mono text-xs">{i.sku}</td>
                    <td className="py-2 text-right tabular-nums">{formatZAR(i.unitPriceCents)}</td>
                    <td className="py-2 text-right">{i.quantity}</td>
                    <td className="py-2 text-right tabular-nums">{formatZAR(i.lineTotalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-3 space-y-1 border-t border-sand pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatZAR(o.subtotalCents)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{formatZAR(o.deliveryFeeCents)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Order total</dt><dd>{formatZAR(o.totalCents)}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-muted">Prices are a snapshot at time of order and don&apos;t change if product prices change later.</p>
          </section>
          {can(actor, "orders:write") && next.length > 0 && (
            <section className="admin-card">
              <h2 className="mb-3 font-display text-xl">Update status</h2>
              <OrderStatusForm orderId={o.id} options={next.map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] }))} courier={o.courier} trackingNumber={o.trackingNumber} />
              <p className="mt-3 text-xs text-muted">Stock policy: items are reserved when the order is placed, deducted from stock when shipped, and released if cancelled.</p>
            </section>
          )}
          <section className="admin-card">
            <h2 className="mb-3 font-display text-xl">History</h2>
            <ol className="space-y-3 text-sm">
              {o.history.map((h) => (
                <li key={h.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold-deep" aria-hidden="true" />
                  <div>
                    <p><strong>{ORDER_STATUS_LABELS[h.toStatus]}</strong>{h.fromStatus && <span className="text-muted"> from {ORDER_STATUS_LABELS[h.fromStatus]}</span>}</p>
                    <p className="text-xs text-muted">{formatDate(h.createdAt, true)} · {h.actor?.name ?? "Customer"}</p>
                    {h.note && <p className="mt-1">{h.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <div className="space-y-4">
          <section className="admin-card text-sm">
            <h2 className="mb-3 font-display text-xl">Customer</h2>
            <p className="font-medium">{o.customerName}</p>
            <p><a className="underline" href={`mailto:${o.customerEmail}`}>{o.customerEmail}</a></p>
            <p><a className="underline" href={`tel:${o.customerPhone}`}>{o.customerPhone}</a></p>
            <p className="mt-2">{o.user ? <Link className="underline" href={`/admin/customers/${o.user.id}`}>Registered customer →</Link> : <Pill>Guest checkout</Pill>}</p>
            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Delivery address</h3>
            <p>{o.addressLine1}{o.addressLine2 && <><br />{o.addressLine2}</>}<br />{o.suburb}, {o.city}<br />{PROVINCE_LABELS[o.province]}, {o.postalCode}</p>
            {o.customerNote && (<><h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Customer note</h3><p className="whitespace-pre-line">{o.customerNote}</p></>)}
            {o.trackingNumber && (<><h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Shipping</h3><p>{o.courier} · <span className="font-mono">{o.trackingNumber}</span></p></>)}
          </section>
          <section className="admin-card text-sm">
            <h2 className="mb-2 font-display text-xl">Payment</h2>
            <Pill tone="warn">{PAYMENT_STATUS_LABELS[o.paymentStatus]}</Pill>
            <p className="mt-2 text-xs text-muted">No online payment was taken. Confirm payment with the customer before dispatch.</p>
          </section>
          <section className="admin-card text-sm">
            <h2 className="mb-1 font-display text-xl">Internal notes</h2>
            <p className="mb-3 text-xs text-muted">Visible to staff only — never shown to the customer.</p>
            {can(actor, "orders:write") && <OrderNoteForm orderId={o.id} />}
            <ul className="mt-3 space-y-3">
              {o.notes.map((n) => (<li key={n.id} className="rounded-md bg-cream/50 p-3"><p className="whitespace-pre-line">{n.body}</p><p className="mt-1 text-xs text-muted">{n.author?.name ?? "Staff"} · {formatDate(n.createdAt, true)}</p></li>))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
