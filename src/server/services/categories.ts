import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { assertCan, type Actor } from "../auth/rbac";
import { audit } from "./audit";
import { UserFacingError } from "./errors";
import { categorySchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";
import { storage, storeImage } from "../storage";
import { ImageValidationError } from "../storage/image-processing";

export async function listCategoriesAdmin(actor: Actor) {
  assertCan(actor, "products:read");
  return prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } });
}

async function maybeImage(file?: { buffer: Buffer; name: string } | null) {
  if (!file) return null;
  try {
    return await storeImage(file.buffer, "categories");
  } catch (e) {
    if (e instanceof ImageValidationError) throw new UserFacingError(e.message);
    throw e;
  }
}

export async function saveCategory(actor: Actor, id: string | null, input: unknown, image?: { buffer: Buffer; name: string } | null) {
  assertCan(actor, "categories:write");
  const d = categorySchema.parse(input);
  const slug = slugify(d.slug || d.name);
  if (!slug) throw new UserFacingError("Please provide a name.", { name: "Required" });
  const stored = await maybeImage(image);
  try {
    const data = { name: d.name, slug, description: d.description || null, sortOrder: d.sortOrder, isActive: d.isActive, ...(stored ? { imageUrl: stored.url } : {}) };
    const cat = id ? await prisma.category.update({ where: { id }, data }) : await prisma.category.create({ data });
    await audit(prisma, { actorId: actor.id, action: id ? "category.update" : "category.create", entityType: "Category", entityId: cat.id, metadata: { name: cat.name } });
    return cat;
  } catch (err) {
    if (stored) await storage().delete(stored.key);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new UserFacingError("A category with this URL slug already exists.", { slug: "Already in use" });
    throw err;
  }
}

export async function deleteCategory(actor: Actor, id: string) {
  assertCan(actor, "categories:write");
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0) throw new UserFacingError(`This category still contains ${count} product(s). Move them to another category or hide the category instead.`);
  const cat = await prisma.category.delete({ where: { id } });
  await audit(prisma, { actorId: actor.id, action: "category.delete", entityType: "Category", entityId: id, metadata: { name: cat.name } });
}
