import Link from "next/link";
import { requireStaff } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { PageHeader } from "@/components/admin/admin-shell";
import { ProductForm } from "@/components/admin/product-form";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireStaff("products:write");
  const categories = await prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } });
  return (
    <>
      <Link href="/admin/products" className="text-sm text-muted hover:text-ink">← Products</Link>
      <PageHeader title="Add product" description="Create the product, its variants (lengths, colours, bundle sets), prices and starting stock." />
      <ProductForm
        categories={categories}
        initial={{ name: "", slug: "", shortDescription: "", description: "", categoryId: "", texture: "", origin: "", hairType: "100% Virgin Human Hair", status: "DRAFT", isAvailable: true, isFeatured: false, isBestSeller: false, seoTitle: "", seoDescription: "",
          variants: [{ sku: "", lengthInches: "16", colour: "Natural Black (1B)", bundleSize: "", label: "", price: "", compareAtPrice: "", stock: "0", lowStockThreshold: "3", isActive: true }] }}
      />
    </>
  );
}
