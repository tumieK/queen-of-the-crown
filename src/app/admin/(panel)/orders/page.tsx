import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import { requireStaff } from "@/server/auth/session";
import { listOrders } from "@/server/services/orders";
import { PageHeader } from "@/components/admin/admin-shell";
import { Pagination, StatusBadge } from "@/components/admin/ui";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatZAR } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";

export const metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const actor = await requireStaff("orders:read");
  const sp = await searchParams;
  const status = ORDER_STATUSES.includes(sp.status as OrderStatus) ? (sp.status as OrderStatus) : "";
  const { orders, total, page, pageCount } = await listOrders(actor, { q: sp.q?.slice(0, 80), status, page: Number(sp.page) || 1 });
  const href = (p: number) => `/admin/orders?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(status ? { status } : {}), page: String(p) })}`;
  return (
    <>
      <PageHeader title="Orders" description={`${total} order${total === 1 ? "" : "s"}${status ? ` · ${ORDER_STATUS_LABELS[status]}` : ""}`} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/orders" className={cn("rounded-full border px-3 py-1 text-sm", !status ? "border-onyx bg-onyx text-ivory" : "border-sand bg-white")}>All</Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={`/admin/orders?status=${s}`} className={cn("rounded-full border px-3 py-1 text-sm", status === s ? "border-onyx bg-onyx text-ivory" : "border-sand bg-white")}>{ORDER_STATUS_LABELS[s]}</Link>
        ))}
      </div>
      <form className="mb-4 flex gap-2" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <label htmlFor="q" className="sr-only">Search orders</label>
        <input id="q" name="q" defaultValue={sp.q} placeholder="Search reference, name, email or phone…" className="admin-input max-w-md" maxLength={80} />
        <button className="rounded-md bg-onyx px-4 text-sm text-ivory">Search</button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-sand bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-sand bg-cream/40 text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Items</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Total</th></tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {orders.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">No orders found.</td></tr>}
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-cream/30">
                <td className="px-4 py-3"><Link href={`/admin/orders/${o.id}`} className="font-mono text-xs underline-offset-2 hover:underline">{o.reference}</Link></td>
                <td className="px-4 py-3"><p>{o.customerName}</p><p className="text-xs text-muted">{o.customerEmail}</p></td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(o.createdAt, true)}</td>
                <td className="px-4 py-3">{o._count.items}</td>
                <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                <td className="px-4 py-3 text-right tabular-nums">{formatZAR(o.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={pageCount} href={href} />
    </>
  );
}
