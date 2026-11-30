import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/rbac";
import { getProductAdmin } from "@/server/services/products";
import { prisma } from "@/server/db";
import { PageHeader } from "@/components/admin/admin-shell";
import { ProductForm } from "@/components/admin/product-form";
import { ImageManager } from "@/components/admin/image-manager";
import { AdminButton, Notice, Pill } from "@/components/admin/ui";
import { productStatusAction, deleteProductAction } from "../../actions";
import { centsToInput } from "@/lib/money";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; error?: string }> }) {
  const actor = await requireStaff("products:read");
  const { id } = await params;
  const sp = await searchParams;
  const [p, categories] = await Promise.all([getProductAdmin(actor, id), prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } })]);
  if (!p) notFound();
  const writable = can(actor, "products:write");
  return (
    <>
      <Link href="/admin/products" className="text-sm text-muted hover:text-ink">← Products</Link>
      <PageHeader
        title={p.name}
        description={`/products/${p.slug}`}
        actions={
          <>
            <Pill tone={p.status === "ACTIVE" ? "good" : p.status === "DRAFT" ? "warn" : "neutral"}>{p.status.toLowerCase()}</Pill>
            {p.status === "ACTIVE" && <Link href={`/products/${p.slug}`} target="_blank" className="rounded-md border border-sand bg-white px-3 py-1.5 text-sm">View on store ↗</Link>}
            {writable && p.status !== "ARCHIVED" && (
              <form action={productStatusAction}><input type="hidden" name="productId" value={p.id} /><input type="hidden" name="status" value="ARCHIVED" /><AdminButton variant="secondary">Archive</AdminButton></form>
            )}
            {writable && p.status === "ARCHIVED" && (
              <form action={productStatusAction}><input type="hidden" name="productId" value={p.id} /><input type="hidden" name="status" value="DRAFT" /><AdminButton variant="secondary">Restore as draft</AdminButton></form>
            )}
            {writable && p._count.orderItems === 0 && (
              <form action={deleteProductAction}><input type="hidden" name="productId" value={p.id} /><AdminButton variant="danger">Delete permanently</AdminButton></form>
            )}
          </>
        }
      />
      <div className="mb-4 space-y-2">
        {sp.created && <Notice kind="success">Product created. Add more images or publish it when ready.</Notice>}
        {sp.error && <Notice kind="error">{sp.error.slice(0, 300)}</Notice>}
        {p._count.orderItems > 0 && <Notice kind="info">This product appears in {p._count.orderItems} order line(s), so it can be archived but not permanently deleted.</Notice>}
      </div>
      <section className="admin-card mb-4">
        <h2 className="mb-3 font-display text-xl">Images</h2>
        {writable ? <ImageManager images={p.images} /> : <p className="text-sm text-muted">{p.images.length} images</p>}
      </section>
      {writable ? (
        <ProductForm
          categories={categories}
          initial={{
            id: p.id, name: p.name, slug: p.slug, shortDescription: p.shortDescription ?? "", description: p.description, categoryId: p.categoryId, texture: p.texture,
            origin: p.origin ?? "", hairType: p.hairType ?? "", status: p.status, isAvailable: p.isAvailable, isFeatured: p.isFeatured, isBestSeller: p.isBestSeller,
            seoTitle: p.seoTitle ?? "", seoDescription: p.seoDescription ?? "",
            variants: p.variants.map((v) => ({
              id: v.id, sku: v.sku, lengthInches: v.lengthInches?.toString() ?? "", colour: v.colour ?? "", bundleSize: v.bundleSize?.toString() ?? "", label: v.label ?? "",
              price: centsToInput(v.priceCents), compareAtPrice: v.compareAtPriceCents ? centsToInput(v.compareAtPriceCents) : "", stock: String(v.stockOnHand), reserved: v.reserved,
              lowStockThreshold: String(v.lowStockThreshold), isActive: v.isActive,
            })),
          }}
        />
      ) : (
        <Notice kind="info">You have read-only access to products. Ask an administrator to change product details or prices.</Notice>
      )}
    </>
  );
}
