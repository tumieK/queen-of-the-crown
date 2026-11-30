import { prisma } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import type { Role } from "@prisma/client";

export { prisma };

export async function resetDb() {
  const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
}

let n = 0;
const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`;

export async function createUser(role: Role = "CUSTOMER", password = "Sup3rSecretPass!") {
  return prisma.user.create({ data: { email: `${role.toLowerCase()}-${uid()}@example.com`, name: `${role} Tester`, role, passwordHash: await hashPassword(password) } });
}

export async function createProductWithStock(stock: number, opts: { priceCents?: number; status?: "ACTIVE" | "DRAFT" | "ARCHIVED"; variants?: number } = {}) {
  const cat = await prisma.category.create({ data: { name: `Cat ${uid()}`, slug: `cat-${uid()}` } });
  const id = uid();
  const product = await prisma.product.create({
    data: {
      name: `Test Bundle ${id}`, slug: `test-bundle-${id}`, description: "Test", categoryId: cat.id, texture: "BODY_WAVE", status: opts.status ?? "ACTIVE",
      priceFromCents: opts.priceCents ?? 100000,
      variants: { create: Array.from({ length: opts.variants ?? 1 }, (_, i) => ({ sku: `T-${id}-${i}`.toUpperCase(), lengthInches: 16 + i * 2, priceCents: (opts.priceCents ?? 100000) + i * 10000, stockOnHand: stock })) },
    },
    include: { variants: { orderBy: { sku: "asc" } } },
  });
  await prisma.storeSettings.upsert({ where: { id: "store" }, update: {}, create: { id: "store", deliveryFeeCents: 15000, freeDeliveryThresholdCents: 250000 } });
  return { product, variant: product.variants[0], category: cat };
}

export function checkoutInput(items: { variantId: string; quantity: number }[], overrides: Record<string, unknown> = {}) {
  return {
    fullName: "Naledi Dlamini", email: "naledi@example.com", phone: "082 123 4567", addressLine1: "12 Rose Street", addressLine2: "",
    suburb: "Sandton", city: "Johannesburg", province: "GAUTENG", postalCode: "2196", notes: "", acceptTerms: "on", items, ...overrides,
  };
}
