import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/rbac";
import { prisma } from "@/server/db";
import { PageHeader } from "@/components/admin/admin-shell";
import { Pill } from "@/components/admin/ui";
import { StockAdjust } from "@/components/admin/stock-adjust";
import { formatDate, cn } from "@/lib/utils";

export const metadata = { title: "Inventory" };

const REASON: Record<string, string> = {
  INITIAL_STOCK: "Initial stock", RESTOCK: "Restock", MANUAL_INCREASE: "Manual increase", MANUAL_DECREASE: "Manual decrease", DAMAGED: "Damaged",
  ORDER_RESERVED: "Reserved (order)", ORDER_RELEASED: "Released (cancelled)", ORDER_FULFILLED: "Shipped (order)",
};

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  const actor = await requireStaff("products:read");
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 60);
  const where: Prisma.ProductVariantWhereInput = {
    product: { status: { not: "ARCHIVED" }, ...(q ? { name: { contains: q, mode: "insensitive" } } : {}) },
    ...(q ? {} : {}),
  };
  const all = await prisma.productVariant.findMany({
    where: q ? { OR: [where, { sku: { contains: q.toUpperCase() } }] } : where,
    include: { product: { select: { id: true, name: true } } },
    orderBy: [{ product: { name: "asc" } }, { sortOrder: "asc" }],
    take: 500,
  });
  const rows = all.filter((v) => {
    const avail = v.stockOnHand - v.reserved;
    if (sp.filter === "low") return v.isActive && avail <= v.lowStockThreshold;
    if (sp.filter === "out") return v.isActive && avail <= 0;
    return true;
  });
  const movements = await prisma.inventoryMovement.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { variant: { select: { sku: true } }, actor: { select: { name: true } }, order: { select: { id: true, reference: true } } } });
  const writable = can(actor, "inventory:write");
  const tab = (f: string | undefined, label: string) => (
    <Link href={`/admin/inventory${f ? `?filter=${f}` : ""}`} className={cn("rounded-full border px-3 py-1 text-sm", sp.filter === f ? "border-onyx bg-onyx text-ivory" : "border-sand bg-white")}>{label}</Link>
  );
  return (
    <>
      <PageHeader title="Inventory" description="On hand = physically in store. Reserved = held for open orders. Available = what customers can order." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tab(undefined, "All variants")}{tab("low", "Low stock")}{tab("out", "Out of stock")}
        <form className="ml-auto flex gap-2" role="search"><label htmlFor="q" className="sr-only">Search</label><input id="q" name="q" defaultValue={q} placeholder="Product or SKU…" className="admin-input w-56" /><button className="rounded-md bg-onyx px-3 text-sm text-ivory">Search</button></form>
      </div>
      <div className="overflow-x-auto rounded-xl border border-sand bg-white">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-sand bg-cream/40 text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3">Product / variant</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3 text-right">On hand</th><th className="px-4 py-3 text-right">Reserved</th><th className="px-4 py-3 text-right">Available</th><th className="px-4 py-3">Status</th>{writable && <th className="px-4 py-3">Adjust</th>}</tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted">Nothing to show.</td></tr>}
            {rows.map((v) => {
              const avail = v.stockOnHand - v.reserved;
              return (
                <tr key={v.id} className={cn(!v.isActive && "opacity-50")}>
                  <td className="px-4 py-2.5"><Link href={`/admin/products/${v.product.id}`} className="hover:underline">{v.product.name}</Link><p className="text-xs text-muted">{[v.lengthInches && `${v.lengthInches}"`, v.colour, v.bundleSize && v.bundleSize > 1 && `${v.bundleSize} bundles`].filter(Boolean).join(" · ")}</p></td>
                  <td className="px-4 py-2.5 font-mono text-xs">{v.sku}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{v.stockOnHand}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{v.reserved}</td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{avail}</td>
                  <td className="px-4 py-2.5">{!v.isActive ? <Pill>inactive</Pill> : avail <= 0 ? <Pill tone="bad">Out of stock</Pill> : avail <= v.lowStockThreshold ? <Pill tone="warn">Low (≤{v.lowStockThreshold})</Pill> : <Pill tone="good">In stock</Pill>}</td>
                  {writable && <td className="px-4 py-2.5"><StockAdjust variantId={v.id} sku={v.sku} /></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <section className="admin-card mt-6">
        <h2 className="mb-3 font-display text-xl">Recent stock movements</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr><th className="pb-2">When</th><th className="pb-2">SKU</th><th className="pb-2">Reason</th><th className="pb-2 text-right">On hand Δ</th><th className="pb-2 text-right">Reserved Δ</th><th className="pb-2 text-right">After (on hand / reserved)</th><th className="pb-2">By / ref</th></tr></thead>
            <tbody className="divide-y divide-sand">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2 whitespace-nowrap">{formatDate(m.createdAt, true)}</td>
                  <td className="py-2 font-mono text-xs">{m.variant.sku}</td>
                  <td className="py-2">{REASON[m.reason]}{m.note && <span className="block text-xs text-muted">{m.note}</span>}</td>
                  <td className="py-2 text-right tabular-nums">{m.onHandDelta > 0 ? `+${m.onHandDelta}` : m.onHandDelta || "—"}</td>
                  <td className="py-2 text-right tabular-nums">{m.reservedDelta > 0 ? `+${m.reservedDelta}` : m.reservedDelta || "—"}</td>
                  <td className="py-2 text-right tabular-nums">{m.onHandAfter} / {m.reservedAfter}</td>
                  <td className="py-2 text-xs">{m.order ? <Link className="font-mono underline" href={`/admin/orders/${m.order.id}`}>{m.order.reference}</Link> : m.actor?.name ?? "System"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
