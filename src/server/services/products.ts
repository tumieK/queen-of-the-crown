import "server-only";
import { Prisma, type HairTexture, type ProductStatus } from "@prisma/client";
import { prisma, type Tx } from "../db";
import { assertCan, type Actor } from "../auth/rbac";
import { audit } from "./audit";
import { UserFacingError } from "./errors";
import { recordInitialStock } from "./inventory";
import { productSchema, type ProductInput } from "@/lib/validation";
import { slugify } from "@/lib/utils";
import { storage, storeImage } from "../storage";
import { ImageValidationError } from "../storage/image-processing";

export const MAX_IMAGES_PER_PRODUCT = 12;

async function uniqueSlug(tx: Tx, base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || "product";
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const clash = await tx.product.findFirst({ where: { slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } });
    if (!clash) return candidate;
  }
  throw new UserFacingError("Could not generate a unique URL slug");
}

export async function recomputePriceFrom(tx: Tx, productId: string): Promise<void> {
  const agg = await tx.productVariant.aggregate({ where: { productId, isActive: true }, _min: { priceCents: true } });
  await tx.product.update({ where: { id: productId }, data: { priceFromCents: agg._min.priceCents ?? 0 } });
}

function translateUniqueError(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    const target = String(err.meta?.target ?? "");
    if (target.includes("sku")) throw new UserFacingError("A variant SKU is already used by another product.", { variants: "Duplicate SKU" });
    if (target.includes("slug")) throw new UserFacingError("That URL slug is already in use.", { slug: "Slug already in use" });
  }
  throw err;
}

function productData(d: ProductInput) {
  return {
    name: d.name,
    shortDescription: d.shortDescription || null,
    description: d.description,
    categoryId: d.categoryId,
    texture: d.texture as HairTexture,
    origin: d.origin || null,
    hairType: d.hairType || null,
    status: d.status as ProductStatus,
    isAvailable: d.isAvailable,
    isFeatured: d.isFeatured,
    isBestSeller: d.isBestSeller,
    seoTitle: d.seoTitle || null,
    seoDescription: d.seoDescription || null,
  };
}

function assertUniqueSkus(d: ProductInput) {
  const skus = d.variants.map((v) => v.sku);
  if (new Set(skus).size !== skus.length) throw new UserFacingError("Each variant needs a unique SKU.", { variants: "Duplicate SKU" });
}

export async function createProduct(actor: Actor, input: unknown) {
  assertCan(actor, "products:write");
  assertCan(actor, "prices:write");
  const d = productSchema.parse(input);
  assertUniqueSkus(d);
  try {
    return await prisma.$transaction(async (tx) => {
      const category = await tx.category.findUnique({ where: { id: d.categoryId }, select: { id: true } });
      if (!category) throw new UserFacingError("Selected category does not exist.", { categoryId: "Invalid category" });
      const settings = await tx.storeSettings.findUnique({ where: { id: "store" } });
      const product = await tx.product.create({
        data: { ...productData(d), slug: await uniqueSlug(tx, d.slug || d.name), archivedAt: d.status === "ARCHIVED" ? new Date() : null },
      });
      for (const [i, v] of d.variants.entries()) {
        const stock = v.initialStock ?? 0;
        const created = await tx.productVariant.create({
          data: {
            productId: product.id,
            sku: v.sku,
            lengthInches: v.lengthInches,
            colour: v.colour,
            bundleSize: v.bundleSize,
            label: v.label,
            priceCents: v.price,
            compareAtPriceCents: v.compareAtPrice,
            stockOnHand: stock,
            lowStockThreshold: v.lowStockThreshold ?? settings?.defaultLowStockThreshold ?? 3,
            isActive: v.isActive,
            sortOrder: i,
          },
        });
        await recordInitialStock(tx, created.id, stock, actor.id);
      }
      await recomputePriceFrom(tx, product.id);
      await audit(tx, { actorId: actor.id, action: "product.create", entityType: "Product", entityId: product.id, metadata: { name: product.name, variants: d.variants.length } });
      return product;
    });
  } catch (err) {
    translateUniqueError(err);
  }
}

export async function updateProduct(actor: Actor, productId: string, input: unknown) {
  assertCan(actor, "products:write");
  const d = productSchema.parse(input);
  assertUniqueSkus(d);
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id: productId }, include: { variants: true } });
      if (!existing) throw new UserFacingError("Product not found");
      const priceChanges: Record<string, { from: number; to: number }> = {};
      const keepIds = new Set(d.variants.filter((v) => v.id).map((v) => v.id!));

      // Removed variants: delete if never ordered, otherwise deactivate (keeps order history intact).
      for (const old of existing.variants.filter((v) => !keepIds.has(v.id))) {
        if (old.reserved > 0) throw new UserFacingError(`Variant ${old.sku} has units reserved for open orders and cannot be removed. Deactivate it instead after those orders are completed.`);
        const ordered = await tx.orderItem.count({ where: { variantId: old.id } });
        if (ordered > 0) await tx.productVariant.update({ where: { id: old.id }, data: { isActive: false } });
        else await tx.productVariant.delete({ where: { id: old.id } });
      }

      for (const [i, v] of d.variants.entries()) {
        const current = v.id ? existing.variants.find((x) => x.id === v.id) : undefined;
        if (v.id && !current) throw new UserFacingError("Variant does not belong to this product.");
        if (current) {
          if (current.priceCents !== v.price || current.compareAtPriceCents !== v.compareAtPrice) {
            assertCan(actor, "prices:write");
            priceChanges[current.sku] = { from: current.priceCents, to: v.price };
          }
          await tx.productVariant.update({
            where: { id: current.id },
            data: { sku: v.sku, lengthInches: v.lengthInches, colour: v.colour, bundleSize: v.bundleSize, label: v.label, priceCents: v.price, compareAtPriceCents: v.compareAtPrice, lowStockThreshold: v.lowStockThreshold ?? current.lowStockThreshold, isActive: v.isActive, sortOrder: i },
          });
          // Stock edits for existing variants: treated as a stock-take (SET) with a ledger entry.
          if (v.initialStock !== null && v.initialStock !== undefined && v.initialStock !== current.stockOnHand) {
            assertCan(actor, "inventory:write");
            if (v.initialStock < current.reserved) throw new UserFacingError(`Stock for ${v.sku} cannot be lower than the ${current.reserved} units reserved for open orders.`);
            const delta = v.initialStock - current.stockOnHand;
            const row = await tx.productVariant.update({ where: { id: current.id }, data: { stockOnHand: v.initialStock }, select: { stockOnHand: true, reserved: true } });
            await tx.inventoryMovement.create({
              data: { variantId: current.id, reason: delta > 0 ? "MANUAL_INCREASE" : "MANUAL_DECREASE", onHandDelta: delta, reservedDelta: 0, onHandAfter: row.stockOnHand, reservedAfter: row.reserved, actorId: actor.id, note: "Updated from product editor" },
            });
          }
        } else {
          assertCan(actor, "prices:write");
          const stock = v.initialStock ?? 0;
          const created = await tx.productVariant.create({
            data: { productId, sku: v.sku, lengthInches: v.lengthInches, colour: v.colour, bundleSize: v.bundleSize, label: v.label, priceCents: v.price, compareAtPriceCents: v.compareAtPrice, stockOnHand: stock, lowStockThreshold: v.lowStockThreshold ?? 3, isActive: v.isActive, sortOrder: i },
          });
          await recordInitialStock(tx, created.id, stock, actor.id);
        }
      }

      const slug = d.slug && d.slug !== existing.slug ? await uniqueSlug(tx, d.slug, productId) : existing.slug;
      const product = await tx.product.update({
        where: { id: productId },
        data: {
          ...productData(d),
          slug,
          archivedAt: d.status === "ARCHIVED" ? (existing.archivedAt ?? new Date()) : null,
        },
      });
      await recomputePriceFrom(tx, productId);
      await audit(tx, { actorId: actor.id, action: "product.update", entityType: "Product", entityId: productId, metadata: { name: product.name, status: product.status, priceChanges } });
      return product;
    });
  } catch (err) {
    translateUniqueError(err);
  }
}

export async function setProductStatus(actor: Actor, productId: string, status: ProductStatus) {
  assertCan(actor, "products:write");
  if (status !== "ARCHIVED") {
    const vCount = await prisma.productVariant.count({ where: { productId, isActive: true } });
    if (vCount === 0) throw new UserFacingError("Add at least one active variant before publishing.");
  }
  const p = await prisma.product.update({ where: { id: productId }, data: { status, archivedAt: status === "ARCHIVED" ? new Date() : null } });
  await audit(prisma, { actorId: actor.id, action: `product.${status.toLowerCase()}`, entityType: "Product", entityId: productId, metadata: { name: p.name } });
  return p;
}

/** Permanent delete is only allowed for products that have never been ordered; otherwise archive. */
export async function deleteProduct(actor: Actor, productId: string) {
  assertCan(actor, "products:write");
  const product = await prisma.product.findUnique({ where: { id: productId }, include: { images: true, _count: { select: { orderItems: true } } } });
  if (!product) throw new UserFacingError("Product not found");
  if (product._count.orderItems > 0) throw new UserFacingError("This product has order history and cannot be deleted. Archive it instead.");
  await prisma.$transaction(async (tx) => {
    await tx.product.delete({ where: { id: productId } });
    await audit(tx, { actorId: actor.id, action: "product.delete", entityType: "Product", entityId: productId, metadata: { name: product.name } });
  });
  for (const img of product.images) await storage().delete(img.storageKey);
}

// ─── Images ───

export async function addProductImages(actor: Actor, productId: string, files: { buffer: Buffer; name: string }[], alt?: string) {
  assertCan(actor, "products:write");
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true, name: true, _count: { select: { images: true } } } });
  if (!product) throw new UserFacingError("Product not found");
  if (product._count.images + files.length > MAX_IMAGES_PER_PRODUCT) throw new UserFacingError(`A product can have at most ${MAX_IMAGES_PER_PRODUCT} images.`);
  const last = await prisma.productImage.findFirst({ where: { productId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  let order = (last?.sortOrder ?? -1) + 1;
  const created = [];
  for (const f of files) {
    let stored;
    try {
      stored = await storeImage(f.buffer, "products");
    } catch (e) {
      if (e instanceof ImageValidationError) throw new UserFacingError(`${f.name.slice(0, 60)}: ${e.message}`);
      throw e;
    }
    created.push(
      await prisma.productImage.create({
        data: { productId, url: stored.url, storageKey: stored.key, width: stored.width, height: stored.height, alt: (alt || product.name).slice(0, 150), sortOrder: order++ },
      }),
    );
  }
  await audit(prisma, { actorId: actor.id, action: "product.images_add", entityType: "Product", entityId: productId, metadata: { count: created.length } });
  return created;
}

export async function replaceProductImage(actor: Actor, imageId: string, file: { buffer: Buffer; name: string }) {
  assertCan(actor, "products:write");
  const img = await prisma.productImage.findUnique({ where: { id: imageId } });
  if (!img) throw new UserFacingError("Image not found");
  let stored;
  try {
    stored = await storeImage(file.buffer, "products");
  } catch (e) {
    if (e instanceof ImageValidationError) throw new UserFacingError(e.message);
    throw e;
  }
  const updated = await prisma.productImage.update({ where: { id: imageId }, data: { url: stored.url, storageKey: stored.key, width: stored.width, height: stored.height } });
  await storage().delete(img.storageKey);
  await audit(prisma, { actorId: actor.id, action: "product.image_replace", entityType: "Product", entityId: img.productId, metadata: { imageId } });
  return updated;
}

export async function deleteProductImage(actor: Actor, imageId: string) {
  assertCan(actor, "products:write");
  const img = await prisma.productImage.findUnique({ where: { id: imageId } });
  if (!img) throw new UserFacingError("Image not found");
  await prisma.productImage.delete({ where: { id: imageId } });
  await storage().delete(img.storageKey);
  await audit(prisma, { actorId: actor.id, action: "product.image_delete", entityType: "Product", entityId: img.productId, metadata: { imageId } });
  return img.productId;
}

export async function moveProductImage(actor: Actor, imageId: string, direction: "up" | "down") {
  assertCan(actor, "products:write");
  const img = await prisma.productImage.findUnique({ where: { id: imageId } });
  if (!img) throw new UserFacingError("Image not found");
  const all = await prisma.productImage.findMany({ where: { productId: img.productId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const idx = all.findIndex((i) => i.id === imageId);
  const swap = direction === "up" ? idx - 1 : idx + 1;
  if (swap < 0 || swap >= all.length) return img.productId;
  [all[idx], all[swap]] = [all[swap], all[idx]];
  await prisma.$transaction(all.map((im, i) => prisma.productImage.update({ where: { id: im.id }, data: { sortOrder: i } })));
  return img.productId;
}

export async function updateImageAlt(actor: Actor, imageId: string, alt: string) {
  assertCan(actor, "products:write");
  const text = alt.trim().slice(0, 150);
  if (!text) throw new UserFacingError("Alt text is required for accessibility.");
  const img = await prisma.productImage.update({ where: { id: imageId }, data: { alt: text } });
  return img.productId;
}

// ─── Admin queries ───

export async function listProductsAdmin(actor: Actor, opts: { q?: string; status?: string; categoryId?: string; page?: number }) {
  assertCan(actor, "products:read");
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.ProductWhereInput = {
    ...(opts.status && ["DRAFT", "ACTIVE", "ARCHIVED"].includes(opts.status) ? { status: opts.status as ProductStatus } : { status: { not: "ARCHIVED" } }),
    ...(opts.categoryId ? { categoryId: opts.categoryId } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { variants: { some: { sku: { contains: q.toUpperCase() } } } }] } : {}),
  };
  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * 20,
      take: 20,
      include: { category: { select: { name: true } }, images: { take: 1, orderBy: { sortOrder: "asc" } }, variants: { select: { priceCents: true, stockOnHand: true, reserved: true, isActive: true } } },
    }),
    prisma.product.count({ where }),
  ]);
  return { products, total, page, pageCount: Math.max(1, Math.ceil(total / 20)) };
}

export async function getProductAdmin(actor: Actor, id: string) {
  assertCan(actor, "products:read");
  return prisma.product.findUnique({
    where: { id },
    include: { images: { orderBy: { sortOrder: "asc" } }, variants: { orderBy: { sortOrder: "asc" } }, category: true, _count: { select: { orderItems: true } } },
  });
}
