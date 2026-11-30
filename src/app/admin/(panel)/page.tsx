import Link from "next/link";
import { requireStaff } from "@/server/auth/session";
import { getDashboard } from "@/server/services/dashboard";
import { PageHeader } from "@/components/admin/admin-shell";
import { StatTile, StatusBadge } from "@/components/admin/ui";
import { OrdersChart } from "@/components/admin/orders-chart";
import { formatZAR } from "@/lib/money";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export default async function DashboardPage() {
  const actor = await requireStaff("dashboard:view");
  const d = await getDashboard(actor);
  const maxStatus = Math.max(1, ...ORDER_STATUSES.map((s) => d.byStatus[s] ?? 0));

  return (
    <>
      <PageHeader title={`Good day, ${actor.name.split(" ")[0]}`} description="Here's how Queen of the Crown is doing." />

      <section aria-label="Key figures" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Total orders" value={d.totalOrders} hint={`${d.orders30} in the last 30 days`} href="/admin/orders" tone="dark" />
        <StatTile label="Pending confirmation" value={d.pending} hint={d.pending ? "Needs your attention" : "All caught up"} href="/admin/orders?status=PENDING_CONFIRMATION" tone={d.pending ? "warning" : "default"} />
        <StatTile label="In progress" value={d.inProgress} hint="Confirmed → shipped" href="/admin/orders?status=PROCESSING" />
        <StatTile label="Delivered" value={d.delivered} hint={`${d.cancelled} cancelled`} href="/admin/orders?status=DELIVERED" />
        <StatTile label="Products" value={d.totalProducts} hint={`${d.activeProducts} live on the store`} href="/admin/products" />
        <StatTile label="Units on hand" value={d.stockOnHand} hint={`${d.stockReserved} reserved for open orders`} href="/admin/inventory" />
        <StatTile label="Low / out of stock" value={d.lowStock.length} hint="Variants at or below threshold" href="/admin/inventory?filter=low" tone={d.lowStock.length ? "warning" : "default"} />
        <StatTile label="Newsletter" value={d.subscribers} hint="Active subscribers" href="/admin/content" />
      </section>

      <section aria-label="Order value" className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="admin-card">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Order value · last 30 days</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{formatZAR(d.orderValue30Cents)}</p>
          <p className="mt-1 text-xs text-muted">All-time (excl. cancelled): {formatZAR(d.orderValueAllCents)}</p>
        </div>
        <div className="admin-card">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Delivered order value</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{formatZAR(d.deliveredValueCents)}</p>
          <p className="mt-1 text-xs text-muted">Value of orders marked delivered</p>
        </div>
        <div className="admin-card border-dashed">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Revenue received online</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{formatZAR(d.revenueReceivedCents)}</p>
          <p className="mt-1 text-xs text-muted">Online payments are not enabled. <strong>Order value is not revenue</strong> — payments arranged offline are not tracked here.</p>
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="admin-card" aria-labelledby="chart-h">
          <h2 id="chart-h" className="font-display text-xl">Orders per day</h2>
          <p className="mb-4 text-xs text-muted">Last 14 days, excluding cancelled. Hover a bar for order value.</p>
          <OrdersChart data={d.series} />
        </section>
        <section className="admin-card" aria-labelledby="status-h">
          <h2 id="status-h" className="mb-4 font-display text-xl">Orders by status</h2>
          <ul className="space-y-3">
            {ORDER_STATUSES.map((s) => (
              <li key={s}>
                <Link href={`/admin/orders?status=${s}`} className="group block">
                  <div className="flex justify-between text-sm"><span className="group-hover:underline">{ORDER_STATUS_LABELS[s]}</span><span className="font-semibold tabular-nums">{d.byStatus[s] ?? 0}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-cream"><div className="h-2 rounded-full bg-[#a87a2c]" style={{ width: `${((d.byStatus[s] ?? 0) / maxStatus) * 100}%` }} /></div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="admin-card" aria-labelledby="recent-h">
          <div className="mb-3 flex items-center justify-between"><h2 id="recent-h" className="font-display text-xl">Recent orders</h2><Link href="/admin/orders" className="text-sm underline">View all</Link></div>
          {d.recentOrders.length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : (
            <ul className="divide-y divide-sand">
              {d.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-cream/40">
                    <div><p className="font-mono text-xs">{o.reference}</p><p className="text-xs text-muted">{o.customerName} · {formatDate(o.createdAt, true)}</p></div>
                    <StatusBadge status={o.status} />
                    <span className="tabular-nums">{formatZAR(o.totalCents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="admin-card" aria-labelledby="low-h">
          <div className="mb-3 flex items-center justify-between"><h2 id="low-h" className="font-display text-xl">Low-stock alerts</h2><Link href="/admin/inventory?filter=low" className="text-sm underline">Manage</Link></div>
          {d.lowStock.length === 0 ? <p className="text-sm text-muted">All variants are above their low-stock thresholds.</p> : (
            <ul className="divide-y divide-sand">
              {d.lowStock.map((v) => {
                const avail = v.stockOnHand - v.reserved;
                return (
                  <li key={v.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div><p>{v.productName}</p><p className="font-mono text-xs text-muted">{v.sku}</p></div>
                    <span className={avail <= 0 ? "font-semibold text-danger" : "font-semibold text-warning"}>{avail <= 0 ? "Out of stock" : `${avail} left`}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
