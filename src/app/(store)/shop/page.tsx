import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listProducts, getFacets, type SortOption } from "@/server/services/catalog";
import { ProductGrid } from "@/components/store/product-card";
import { ShopFilters, SortSelect } from "@/components/store/shop-filters";
import { EmptyState } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { parseRandsToCents } from "@/lib/money";

type SP = Promise<Record<string, string | string[] | undefined>>;

const arr = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const cat = one(sp.category);
  const facets = await getFacets();
  const category = facets.categories.find((c) => c.slug === cat);
  return {
    title: category ? `${category.name} — Luxury Hair` : one(sp.q) ? `Search: ${one(sp.q)}` : "Shop All Hair, Wigs & Bundles",
    description: category?.description ?? "Browse luxury virgin hair bundles, HD lace wigs, closures and frontals. Delivered across South Africa.",
    alternates: { canonical: category ? `/shop?category=${category.slug}` : "/shop" },
  };
}

export default async function ShopPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const sort = (["newest", "price-asc", "price-desc", "featured"].includes(one(sp.sort) ?? "") ? one(sp.sort) : "newest") as SortOption;
  const min = one(sp.min) ? parseRandsToCents(one(sp.min)!) ?? undefined : undefined;
  const max = one(sp.max) ? parseRandsToCents(one(sp.max)!) ?? undefined : undefined;
  const page = Math.max(1, parseInt(one(sp.page) ?? "1", 10) || 1);
  const filters = {
    q: one(sp.q),
    category: one(sp.category),
    textures: arr(sp.texture).slice(0, 10),
    lengths: arr(sp.length).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 100).slice(0, 20),
    minPrice: min,
    maxPrice: max,
    inStock: one(sp.inStock) === "1",
    sort,
    page,
  };
  const [{ products, total, pageCount }, facets] = await Promise.all([listProducts(filters), getFacets()]);
  const category = facets.categories.find((c) => c.slug === filters.category);

  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) for (const x of arr(v)) if (k !== "page") q.append(k, x);
    q.set("page", String(p));
    return `/shop?${q.toString()}`;
  };

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-onyx via-plum-deep to-plum py-16 text-ivory sm:py-20">
        <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-gold/20 blur-[100px]" aria-hidden="true" />
        <div className="container-luxe relative">
          <nav aria-label="Breadcrumb" className="mb-4 text-xs uppercase tracking-[0.2em] text-ivory/60">
            <Link href="/" className="hover:text-gold-light">Home</Link> <span className="mx-2">/</span> <span aria-current="page">{category?.name ?? "Shop"}</span>
          </nav>
          <h1 className="text-5xl sm:text-6xl">{filters.q ? <>Results for <em className="text-gold-gradient">&ldquo;{filters.q}&rdquo;</em></> : (category?.name ?? "The Collection")}</h1>
          <p className="mt-4 max-w-xl text-ivory/70">{category?.description ?? "Luxury virgin hair, wigs, closures and frontals — every strand hand-inspected."}</p>
        </div>
      </section>

      <div className="container-luxe grid gap-10 py-12 lg:grid-cols-[15rem_1fr]">
        <Suspense>
          <ShopFilters categories={facets.categories} lengths={facets.lengths} maxPriceRands={Math.ceil(facets.maxPriceCents / 100)} />
        </Suspense>
        <div>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-sand pb-4">
            <p className="text-sm text-muted" aria-live="polite">{total} {total === 1 ? "piece" : "pieces"}</p>
            <Suspense><SortSelect /></Suspense>
          </div>
          {products.length === 0 ? (
            <EmptyState title="No matches found">
              <p className="max-w-sm text-sm text-muted">Try removing a filter or searching for a different texture.</p>
              <ButtonLink href="/shop" variant="outline">View all hair</ButtonLink>
            </EmptyState>
          ) : (
            <ProductGrid products={products} priorityCount={4} />
          )}
          {pageCount > 1 && (
            <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-2">
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
                <Link key={p} href={pageHref(p)} aria-current={p === page ? "page" : undefined} className={`flex h-10 w-10 items-center justify-center border text-sm transition-colors ${p === page ? "border-onyx bg-onyx text-ivory" : "border-sand hover:border-onyx"}`}>
                  {p}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </div>
    </>
  );
}
