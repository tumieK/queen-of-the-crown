import Image from "next/image";
import { requireStaff } from "@/server/auth/session";
import { listCategoriesAdmin } from "@/server/services/categories";
import { PageHeader } from "@/components/admin/admin-shell";
import { CategoryForm } from "@/components/admin/category-form";
import { Pill } from "@/components/admin/ui";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const actor = await requireStaff("categories:write");
  const cats = await listCategoriesAdmin(actor);
  return (
    <>
      <PageHeader title="Categories" description="Organise products into collections shown on the store." />
      <section className="admin-card mb-6"><h2 className="mb-3 font-display text-xl">New category</h2><CategoryForm /></section>
      <ul className="space-y-3">
        {cats.map((c) => (
          <li key={c.id} className="admin-card flex gap-4">
            <div className="relative hidden h-24 w-20 shrink-0 overflow-hidden rounded bg-cream sm:block">{c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="80px" className="object-cover" />}</div>
            <div className="flex-1">
              <div className="mb-2 flex items-center gap-2"><h2 className="font-display text-xl">{c.name}</h2>{!c.isActive && <Pill>hidden</Pill>}<span className="text-xs text-muted">{c._count.products} products</span></div>
              <CategoryForm cat={{ id: c.id, name: c.name, slug: c.slug, description: c.description, sortOrder: c.sortOrder, isActive: c.isActive, productCount: c._count.products }} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
