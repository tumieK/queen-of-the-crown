import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/rbac";
import { getCustomer } from "@/server/services/customers";
import { PageHeader } from "@/components/admin/admin-shell";
import { AdminButton, Pill, StatusBadge } from "@/components/admin/ui";
import { toggleCustomerAction } from "../../actions";
import { formatZAR } from "@/lib/money";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Customer" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff("customers:read");
  const { id } = await params;
  const c = await getCustomer(actor, id);
  if (!c) notFound();
  const lifetime = c.orders.filter((o) => o.status !== "CANCELLED").reduce((s, o) => s + o.totalCents, 0);
  return (
    <>
      <Link href="/admin/customers" className="text-sm text-muted hover:text-ink">← Customers</Link>
      <PageHeader
        title={c.name}
        description={`Customer since ${formatDate(c.createdAt)}`}
        actions={can(actor, "customers:write") && (
          <form action={toggleCustomerAction}>
            <input type="hidden" name="userId" value={c.id} />
            <input type="hidden" name="disable" value={c.disabledAt ? "0" : "1"} />
            <AdminButton variant={c.disabledAt ? "secondary" : "danger"}>{c.disabledAt ? "Re-enable account" : "Disable account"}</AdminButton>
          </form>
        )}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <section className="admin-card space-y-1 text-sm">
          <h2 className="mb-2 font-display text-xl">Contact</h2>
          <p><a className="underline" href={`mailto:${c.email}`}>{c.email}</a> {c.emailVerifiedAt ? <Pill tone="good">verified</Pill> : <Pill tone="warn">unverified</Pill>}</p>
          <p>{c.phone ?? "No phone on file"}</p>
          <p className="pt-2">Status: {c.disabledAt ? <Pill tone="bad">disabled {formatDate(c.disabledAt)}</Pill> : <Pill tone="good">active</Pill>}</p>
          <p>Last sign-in: {c.lastLoginAt ? formatDate(c.lastLoginAt, true) : "—"}</p>
          <p className="pt-2">Lifetime order value: <strong>{formatZAR(lifetime)}</strong></p>
          <p className="pt-2 text-xs text-muted">Disabling an account signs the customer out everywhere and blocks sign-in. Their order history is kept.</p>
        </section>
        <section className="admin-card">
          <h2 className="mb-3 font-display text-xl">Order history</h2>
          {c.orders.length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : (
            <ul className="divide-y divide-sand">
              {c.orders.map((o) => (
                <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-cream/40"><span className="font-mono text-xs">{o.reference}</span><span className="text-xs text-muted">{formatDate(o.createdAt)}</span><StatusBadge status={o.status} /><span className="tabular-nums">{formatZAR(o.totalCents)}</span></Link></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
