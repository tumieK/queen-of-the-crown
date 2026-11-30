import Link from "next/link";
import { requireStaff } from "@/server/auth/session";
import { listCustomers, listGuestCustomers } from "@/server/services/customers";
import { PageHeader } from "@/components/admin/admin-shell";
import { Pagination, Pill } from "@/components/admin/ui";
import { formatZAR } from "@/lib/money";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const actor = await requireStaff("customers:read");
  const sp = await searchParams;
  const [{ customers, total, page, pageCount }, guests] = await Promise.all([listCustomers(actor, { q: sp.q?.slice(0, 80), page: Number(sp.page) || 1 }), listGuestCustomers(actor, 30)]);
  return (
    <>
      <PageHeader title="Customers" description={`${total} registered account${total === 1 ? "" : "s"}`} />
      <form className="mb-4 flex gap-2" role="search"><label htmlFor="q" className="sr-only">Search</label><input id="q" name="q" defaultValue={sp.q} placeholder="Name, email or phone…" className="admin-input max-w-sm" /><button className="rounded-md bg-onyx px-4 text-sm text-ivory">Search</button></form>
      <div className="overflow-x-auto rounded-xl border border-sand bg-white">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="border-b border-sand bg-cream/40 text-left text-xs uppercase tracking-wider text-muted"><tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Orders</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-sand">
            {customers.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted">No registered customers yet.</td></tr>}
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-cream/30">
                <td className="px-4 py-3"><Link href={`/admin/customers/${c.id}`} className="font-medium hover:underline">{c.name}</Link><p className="text-xs text-muted">{c.email}</p></td>
                <td className="px-4 py-3">{c.phone ?? "—"}</td>
                <td className="px-4 py-3">{formatDate(c.createdAt)}</td>
                <td className="px-4 py-3">{c._count.orders}</td>
                <td className="space-x-1 px-4 py-3">{c.disabledAt ? <Pill tone="bad">disabled</Pill> : <Pill tone="good">active</Pill>}{!c.emailVerifiedAt && <Pill tone="warn">unverified</Pill>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={pageCount} href={(p) => `/admin/customers?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), page: String(p) })}`} />
      <section className="admin-card mt-6">
        <h2 className="font-display text-xl">Guest customers</h2>
        <p className="mb-3 text-xs text-muted">Customers who ordered without an account (grouped by email). If they register later with the same email, their orders are linked automatically.</p>
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr><th className="pb-2">Name</th><th className="pb-2">Email</th><th className="pb-2">Orders</th><th className="pb-2 text-right">Order value</th><th className="pb-2">Last order</th></tr></thead>
          <tbody className="divide-y divide-sand">
            {guests.map((g) => (
              <tr key={g.customerEmail + g.customerName}><td className="py-2">{g.customerName}</td><td className="py-2"><Link className="underline" href={`/admin/orders?q=${encodeURIComponent(g.customerEmail)}`}>{g.customerEmail}</Link></td><td className="py-2">{g._count._all}</td><td className="py-2 text-right tabular-nums">{formatZAR(g._sum.totalCents ?? 0)}</td><td className="py-2">{g._max.createdAt ? formatDate(g._max.createdAt) : "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
