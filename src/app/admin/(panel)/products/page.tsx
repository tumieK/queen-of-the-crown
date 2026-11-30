import Image from "next/image";
import Link from "next/link";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/rbac";
import { listProductsAdmin } from "@/server/services/products";
import { prisma } from "@/server/db";
import { PageHeader } from "@/components/admin/admin-shell";
import { AdminLink, Pagination, Pill, Notice } from "@/components/admin/ui";
import { formatZAR } from "@/lib/money";
import { TEXTURE_LABELS } from "@/lib/constants";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string; page?: string; deleted?: string }> }) {
  const actor = await requireStaff("products:read");
  const sp = await searchParams;
  const [{ products, total, page, pageCount }, cats] = await Promise.all([
    listProductsAdmin(actor, { q: sp.q?.slice(0, 80), status: sp.status, categoryId: sp.category, page: Number(sp.page) || 1 }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const href = (p: number) => `/admin/products?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}), ...(sp.category ? { category: sp.category } : {}), page: String(p) })}`;
  return (
    <>
      <PageHeader title="Products" description={`${total} product${total === 1 ? "" : "s"}`} actions={can(actor, "products:write") && <AdminLink href="/admin/products/new">+ Add product</AdminLink>} />
      {sp.deleted && <div className="mb-4"><Notice kind="success">Product deleted.</Notice></div>}
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <label htmlFor="q" className="sr-only">Search</label>
        <input id="q" name="q" defaultValue={sp.q} placeholder="Search name or SKU…" className="admin-input max-w-xs" maxLength={80} />
        <label htmlFor="status" className="sr-only">Status</label>
        <select id="status" name="status" defaultValue={sp.status ?? ""} className="admin-input max-w-[12rem]"><option value="">Active & drafts</option><option value="ACTIVE">Active</option><option value="DRAFT">Drafts</option><option value="ARCHIVED">Archived</option></select>
        <label htmlFor="category" className="sr-only">Category</label>
        <select id="category" name="category" defaultValue={sp.category ?? ""} className="admin-input max-w-[12rem]"><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button className="rounded-md bg-onyx px-4 text-sm text-ivory">Filter</button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-sand bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-sand bg-cream/40 text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Available</th><th className="px-4 py-3">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {products.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted">No products found.</td></tr>}
            {products.map((p) => {
              const active = p.variants.filter((v) => v.isActive);
              const avail = active.reduce((s, v) => s + v.stockOnHand - v.reserved, 0);
              const prices = active.map((v) => v.priceCents);
              return (
                <tr key={p.id} className="hover:bg-cream/30">
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                      <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded bg-cream">{p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="40px" className="object-cover" />}</span>
                      <span><span className="font-medium hover:underline">{p.name}</span><span className="block text-xs text-muted">{TEXTURE_LABELS[p.texture]} · {active.length} variant{active.length === 1 ? "" : "s"}</span></span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">{p.category.name}</td>
                  <td className="px-4 py-3 tabular-nums">{prices.length ? (Math.min(...prices) === Math.max(...prices) ? formatZAR(prices[0]) : `${formatZAR(Math.min(...prices))} – ${formatZAR(Math.max(...prices))}`) : "—"}</td>
                  <td className="px-4 py-3">{avail <= 0 ? <Pill tone="bad">Out of stock</Pill> : <span className="tabular-nums">{avail}</span>}</td>
                  <td className="space-x-1 px-4 py-3">
                    <Pill tone={p.status === "ACTIVE" ? "good" : p.status === "DRAFT" ? "warn" : "neutral"}>{p.status.toLowerCase()}</Pill>
                    {!p.isAvailable && <Pill tone="bad">unavailable</Pill>}
                    {p.isFeatured && <Pill tone="gold">featured</Pill>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={pageCount} href={href} />
    </>
  );
}
