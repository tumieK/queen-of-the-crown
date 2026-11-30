import "server-only";
import type { HairTexture, Prisma } from "@prisma/client";
import { prisma } from "../db";
import { TEXTURES } from "@/lib/constants";

/** Storefront visibility rule, applied everywhere products are listed publicly. */
export const PUBLIC_PRODUCT: Prisma.ProductWhereInput = { status: "ACTIVE", category: { isActive: true } };

const cardInclude = {
  category: { select: { name: true, slug: true } },
  images: { orderBy: { sortOrder: "asc" }, take: 2, select: { url: true, alt: true, width: true, height: true } },
  variants: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { priceCents: "asc" }], select: { id: true, priceCents: true, compareAtPriceCents: true, stockOnHand: true, reserved: true, lengthInches: true } },
} satisfies Prisma.ProductInclude;

export type ProductCardData = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

export function totalAvailable(p: { isAvailable: boolean; variants: { stockOnHand: number; reserved: number }[] }): number {
  if (!p.isAvailable) return 0;
  return p.variants.reduce((s, v) => s + Math.max(0, v.stockOnHand - v.reserved), 0);
}

export type SortOption = "newest" | "price-asc" | "price-desc" | "featured";

export interface CatalogFilters {
  q?: string;
  category?: string;
  textures?: string[];
  minPrice?: number; // cents
  maxPrice?: number; // cents
  lengths?: number[];
  inStock?: boolean;
  sort?: SortOption;
  page?: number;
}

export const PAGE_SIZE = 12;

export async function listProducts(f: CatalogFilters) {
  const textures = (f.textures ?? []).filter((t): t is HairTexture => (TEXTURES as string[]).includes(t));
  const q = f.q?.trim().slice(0, 80);
  const variantFilter: Prisma.ProductVariantWhereInput = {
    isActive: true,
    ...(f.lengths?.length ? { lengthInches: { in: f.lengths } } : {}),
    ...(f.minPrice !== undefined || f.maxPrice !== undefined ? { priceCents: { gte: f.minPrice ?? 0, lte: f.maxPrice ?? 1_000_000_00 } } : {}),
  };
  const hasVariantFilter = !!(f.lengths?.length || f.minPrice !== undefined || f.maxPrice !== undefined);
  const where: Prisma.ProductWhereInput = {
    AND: [
      PUBLIC_PRODUCT,
      f.category ? { category: { slug: f.category } } : {},
      textures.length ? { texture: { in: textures } } : {},
      hasVariantFilter ? { variants: { some: variantFilter } } : {},
      f.inStock ? { isAvailable: true, variants: { some: { isActive: true, stockOnHand: { gt: 0 } } } } : {},
      q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { shortDescription: { contains: q, mode: "insensitive" } },
              { origin: { contains: q, mode: "insensitive" } },
              { category: { name: { contains: q, mode: "insensitive" } } },
              { variants: { some: { sku: { equals: q.toUpperCase() } } } },
            ],
          }
        : {},
    ],
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    f.sort === "price-asc"
      ? [{ priceFromCents: "asc" }]
      : f.sort === "price-desc"
        ? [{ priceFromCents: "desc" }]
        : f.sort === "featured"
          ? [{ isFeatured: "desc" }, { isBestSeller: "desc" }, { createdAt: "desc" }]
          : [{ createdAt: "desc" }];
  const page = Math.max(1, Math.min(f.page ?? 1, 500));
  const [products, total] = await Promise.all([
    prisma.product.findMany({ where, orderBy: [...orderBy, { id: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: cardInclude }),
    prisma.product.count({ where }),
  ]);
  return { products, total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getFacets() {
  const [categories, lengths, price] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true, description: true, imageUrl: true, _count: { select: { products: { where: { status: "ACTIVE" } } } } },
    }),
    prisma.productVariant.findMany({ where: { isActive: true, lengthInches: { not: null }, product: PUBLIC_PRODUCT }, distinct: ["lengthInches"], select: { lengthInches: true }, orderBy: { lengthInches: "asc" } }),
    prisma.productVariant.aggregate({ where: { isActive: true, product: PUBLIC_PRODUCT }, _min: { priceCents: true }, _max: { priceCents: true } }),
  ]);
  return {
    categories,
    lengths: lengths.map((l) => l.lengthInches!).filter(Boolean),
    minPriceCents: price._min.priceCents ?? 0,
    maxPriceCents: price._max.priceCents ?? 0,
  };
}

export async function getHomeCollections() {
  const base = { where: PUBLIC_PRODUCT, include: cardInclude, take: 8 } as const;
  const [featured, bestSellers, newArrivals] = await Promise.all([
    prisma.product.findMany({ ...base, where: { ...PUBLIC_PRODUCT, isFeatured: true }, orderBy: { updatedAt: "desc" } }),
    prisma.product.findMany({ ...base, where: { ...PUBLIC_PRODUCT, isBestSeller: true }, orderBy: { updatedAt: "desc" } }),
    prisma.product.findMany({ ...base, orderBy: { createdAt: "desc" } }),
  ]);
  return { featured, bestSellers, newArrivals };
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findFirst({
    where: { slug, ...PUBLIC_PRODUCT },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { lengthInches: "asc" }, { priceCents: "asc" }] },
    },
  });
}

export async function getRelatedProducts(product: { id: string; categoryId: string; texture: HairTexture }, take = 4) {
  return prisma.product.findMany({
    where: { ...PUBLIC_PRODUCT, id: { not: product.id }, OR: [{ categoryId: product.categoryId }, { texture: product.texture }] },
    include: cardInclude,
    orderBy: [{ isBestSeller: "desc" }, { createdAt: "desc" }],
    take,
  });
}

export async function getActiveTestimonials() {
  return prisma.testimonial.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], take: 9 });
}

/** Re-prices and re-checks a client cart against the database (never trusts client prices). */
export async function validateCart(items: { variantId: string; quantity: number }[]) {
  const ids = [...new Set(items.map((i) => i.variantId))].slice(0, 50);
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: ids } },
    include: { product: { select: { name: true, slug: true, status: true, isAvailable: true, category: { select: { isActive: true } }, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true, alt: true } } } } },
  });
  const map = new Map(variants.map((v) => [v.id, v]));
  return items.map((i) => {
    const v = map.get(i.variantId);
    if (!v || !v.isActive || v.product.status !== "ACTIVE" || !v.product.category.isActive) {
      return { variantId: i.variantId, quantity: i.quantity, unavailable: true as const };
    }
    const avail = v.product.isAvailable ? Math.max(0, v.stockOnHand - v.reserved) : 0;
    return {
      variantId: v.id,
      quantity: i.quantity,
      unavailable: false as const,
      available: avail,
      productName: v.product.name,
      slug: v.product.slug,
      image: v.product.images[0] ?? null,
      sku: v.sku,
      lengthInches: v.lengthInches,
      colour: v.colour,
      bundleSize: v.bundleSize,
      label: v.label,
      priceCents: v.priceCents,
      compareAtPriceCents: v.compareAtPriceCents,
    };
  });
}
