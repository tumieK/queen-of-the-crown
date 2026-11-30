import { beforeEach, describe, expect, it } from "vitest";
import { prisma, resetDb, createUser, createProductWithStock, checkoutInput } from "../helpers/db";
import { placeOrder, updateOrderStatus, getOrderForViewToken, trackOrder, generateOrderReference } from "@/server/services/orders";
import { adjustStock } from "@/server/services/inventory";
import { updateProduct } from "@/server/services/products";
import { UserFacingError, InsufficientStockError } from "@/server/services/errors";

beforeEach(resetDb);

const stock = (id: string) => prisma.productVariant.findUniqueOrThrow({ where: { id }, select: { stockOnHand: true, reserved: true } });

describe("order submission", () => {
  it("saves the order, items, history and reserves stock", async () => {
    const { variant } = await createProductWithStock(5, { priceCents: 120000 });
    const res = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 2 }]), null);
    expect(res.reference).toMatch(/^QOC-\d{6}-[0-9A-HJ-NP-Z]{6}$/);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: res.id }, include: { items: true, history: true } });
    expect(order.status).toBe("PENDING_CONFIRMATION");
    expect(order.paymentStatus).toBe("NOT_REQUIRED_YET");
    expect(order.subtotalCents).toBe(240000);
    expect(order.deliveryFeeCents).toBe(15000); // below R2 500 free-delivery threshold
    expect(order.totalCents).toBe(255000);
    expect(order.items[0]).toMatchObject({ sku: variant.sku, unitPriceCents: 120000, quantity: 2, lineTotalCents: 240000 });
    expect(order.history).toHaveLength(1);
    expect(await stock(variant.id)).toEqual({ stockOnHand: 5, reserved: 2 });
    const movements = await prisma.inventoryMovement.findMany({ where: { orderId: res.id } });
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ reason: "ORDER_RESERVED", reservedDelta: 2, onHandAfter: 5, reservedAfter: 2 });
  });

  it("applies free delivery at the threshold", async () => {
    const { variant } = await createProductWithStock(5, { priceCents: 250000 });
    const res = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null);
    const o = await prisma.order.findUniqueOrThrow({ where: { id: res.id } });
    expect(o.deliveryFeeCents).toBe(0);
  });

  it("prevents ordering more than available stock", async () => {
    const { variant } = await createProductWithStock(2);
    await expect(placeOrder(checkoutInput([{ variantId: variant.id, quantity: 3 }]), null)).rejects.toBeInstanceOf(InsufficientStockError);
    expect(await stock(variant.id)).toEqual({ stockOnHand: 2, reserved: 0 });
    expect(await prisma.order.count()).toBe(0); // transaction rolled back, no orphan order
  });

  it("merges duplicate cart lines before checking stock", async () => {
    const { variant } = await createProductWithStock(3);
    await expect(placeOrder(checkoutInput([{ variantId: variant.id, quantity: 2 }, { variantId: variant.id, quantity: 2 }]), null)).rejects.toBeInstanceOf(InsufficientStockError);
  });

  it("CONCURRENCY: 12 simultaneous orders for 3 units never oversell", async () => {
    const { variant } = await createProductWithStock(3);
    const results = await Promise.allSettled(Array.from({ length: 12 }, (_, i) => placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }], { email: `buyer${i}@example.com` }), null)));
    const ok = results.filter((r) => r.status === "fulfilled");
    expect(ok).toHaveLength(3);
    for (const r of results) if (r.status === "rejected") expect(r.reason).toBeInstanceOf(InsufficientStockError);
    expect(await stock(variant.id)).toEqual({ stockOnHand: 3, reserved: 3 });
    expect(await prisma.order.count()).toBe(3);
  });

  it("CONCURRENCY: multi-item orders in opposite line order do not deadlock or oversell", async () => {
    const { product } = await createProductWithStock(4, { variants: 2 });
    const [a, b] = product.variants;
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) => placeOrder(checkoutInput(i % 2 ? [{ variantId: a.id, quantity: 1 }, { variantId: b.id, quantity: 1 }] : [{ variantId: b.id, quantity: 1 }, { variantId: a.id, quantity: 1 }]), null)),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(4);
    expect(await stock(a.id)).toEqual({ stockOnHand: 4, reserved: 4 });
    expect(await stock(b.id)).toEqual({ stockOnHand: 4, reserved: 4 });
  });

  it("rejects draft/archived/unavailable products", async () => {
    const { variant } = await createProductWithStock(5, { status: "DRAFT" });
    await expect(placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null)).rejects.toBeInstanceOf(UserFacingError);
    const { variant: v2, product } = await createProductWithStock(5);
    await prisma.product.update({ where: { id: product.id }, data: { isAvailable: false } });
    await expect(placeOrder(checkoutInput([{ variantId: v2.id, quantity: 1 }]), null)).rejects.toBeInstanceOf(UserFacingError);
  });

  it("rejects invalid input with field errors", async () => {
    const { variant } = await createProductWithStock(5);
    const err = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }], { email: "not-an-email", postalCode: "12" }), null).catch((e) => e);
    expect(err).toBeInstanceOf(UserFacingError);
    expect(err.fields.email).toBeDefined();
    expect(err.fields.postalCode).toBeDefined();
  });

  it("ignores any client-supplied price — always uses the database price", async () => {
    const { variant } = await createProductWithStock(5, { priceCents: 150000 });
    const input = checkoutInput([{ variantId: variant.id, quantity: 1 }]);
    (input.items[0] as Record<string, unknown>).priceCents = 1; // tampered
    const res = await placeOrder({ ...input, totalCents: 1 }, null);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: res.id } })).subtotalCents).toBe(150000);
  });

  it("generates unique references", async () => {
    const refs = new Set(Array.from({ length: 5000 }, () => generateOrderReference()));
    expect(refs.size).toBe(5000);
    const { variant } = await createProductWithStock(20);
    const orders = await Promise.all(Array.from({ length: 8 }, () => placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null)));
    expect(new Set(orders.map((o) => o.reference)).size).toBe(8);
  });

  it("order items keep name, SKU and price even after the product changes", async () => {
    const admin = await createUser("ADMIN");
    const { variant, product, category } = await createProductWithStock(5, { priceCents: 100000 });
    const res = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null);
    await updateProduct(admin, product.id, {
      name: "Renamed Product", description: "d", categoryId: category.id, texture: "STRAIGHT", status: "ACTIVE", isAvailable: true, isFeatured: false, isBestSeller: false,
      variants: [{ id: variant.id, sku: "NEW-SKU-1", price: "2000", isActive: true }],
    });
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: res.id } });
    expect(item).toMatchObject({ productName: product.name, sku: variant.sku, unitPriceCents: 100000 });
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).priceCents).toBe(200000);
  });
});

describe("order lifecycle & inventory policy", () => {
  it("ship deducts on-hand; cancel releases; delivered is terminal", async () => {
    const admin = await createUser("ADMIN");
    const { variant } = await createProductWithStock(5);
    const a = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 2 }]), null);
    const b = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null);
    expect(await stock(variant.id)).toEqual({ stockOnHand: 5, reserved: 3 });

    await updateOrderStatus(admin, { orderId: a.id, status: "CONFIRMED" });
    await updateOrderStatus(admin, { orderId: a.id, status: "SHIPPED", courier: "Courier Guy", trackingNumber: "TCG123" });
    expect(await stock(variant.id)).toEqual({ stockOnHand: 3, reserved: 1 });

    await updateOrderStatus(admin, { orderId: b.id, status: "CANCELLED", note: "Customer changed mind" });
    expect(await stock(variant.id)).toEqual({ stockOnHand: 3, reserved: 0 });

    await updateOrderStatus(admin, { orderId: a.id, status: "DELIVERED" });
    await expect(updateOrderStatus(admin, { orderId: a.id, status: "CANCELLED" })).rejects.toThrow(/Cannot change/);
    await expect(updateOrderStatus(admin, { orderId: b.id, status: "CONFIRMED" })).rejects.toThrow(/Cannot change/);
    expect(await stock(variant.id)).toEqual({ stockOnHand: 3, reserved: 0 });

    const o = await prisma.order.findUniqueOrThrow({ where: { id: a.id }, include: { history: true } });
    expect(o.status).toBe("DELIVERED");
    expect(o.trackingNumber).toBe("TCG123");
    expect(o.shippedAt && o.deliveredAt && o.confirmedAt).toBeTruthy();
    expect(o.history.map((h) => h.toStatus)).toEqual(["PENDING_CONFIRMATION", "CONFIRMED", "SHIPPED", "DELIVERED"]);
    expect(await prisma.auditLog.count({ where: { action: "order.status_change" } })).toBe(4);
  });

  it("rejects skipping straight from pending to shipped", async () => {
    const admin = await createUser("ADMIN");
    const { variant } = await createProductWithStock(5);
    const a = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null);
    await expect(updateOrderStatus(admin, { orderId: a.id, status: "SHIPPED" })).rejects.toThrow(/Cannot change/);
  });

  it("concurrent duplicate status updates apply stock changes only once", async () => {
    const admin = await createUser("ADMIN");
    const { variant } = await createProductWithStock(5);
    const a = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 2 }]), null);
    const results = await Promise.allSettled([1, 2, 3].map(() => updateOrderStatus(admin, { orderId: a.id, status: "CANCELLED" })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stock(variant.id)).toEqual({ stockOnHand: 5, reserved: 0 });
  });
});

describe("manual stock adjustments", () => {
  it("restocks, decreases, sets and records every movement", async () => {
    const admin = await createUser("ADMIN");
    const { variant } = await createProductWithStock(2);
    await adjustStock(admin, { variantId: variant.id, type: "RESTOCK", quantity: 10, note: "Shipment #4" });
    await adjustStock(admin, { variantId: variant.id, type: "DAMAGED", quantity: 1 });
    await adjustStock(admin, { variantId: variant.id, type: "SET", quantity: 7 });
    expect(await stock(variant.id)).toEqual({ stockOnHand: 7, reserved: 0 });
    const m = await prisma.inventoryMovement.findMany({ where: { variantId: variant.id }, orderBy: { createdAt: "asc" } });
    expect(m.map((x) => [x.reason, x.onHandDelta, x.onHandAfter])).toEqual([["RESTOCK", 10, 12], ["DAMAGED", -1, 11], ["MANUAL_DECREASE", -4, 7]]);
    expect(m[0].actorId).toBe(admin.id);
  });

  it("cannot reduce stock below what is reserved for open orders", async () => {
    const admin = await createUser("ADMIN");
    const { variant } = await createProductWithStock(5);
    await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 4 }]), null);
    await expect(adjustStock(admin, { variantId: variant.id, type: "MANUAL_DECREASE", quantity: 2 })).rejects.toThrow(/reserved/);
    await expect(adjustStock(admin, { variantId: variant.id, type: "SET", quantity: 3 })).rejects.toThrow(/reserved/);
    expect(await stock(variant.id)).toEqual({ stockOnHand: 5, reserved: 4 });
  });

  it("database CHECK constraints block negative stock even if code is bypassed", async () => {
    const { variant } = await createProductWithStock(1);
    await expect(prisma.productVariant.update({ where: { id: variant.id }, data: { stockOnHand: -1 } })).rejects.toThrow();
    await expect(prisma.productVariant.update({ where: { id: variant.id }, data: { reserved: 5 } })).rejects.toThrow();
  });
});

describe("order access control (IDOR)", () => {
  it("confirmation requires the secret token; tracking requires matching email", async () => {
    const { variant } = await createProductWithStock(5);
    const res = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null);
    expect(await getOrderForViewToken(res.reference, res.viewToken)).not.toBeNull();
    expect(await getOrderForViewToken(res.reference, "guessed-token-guessed-token")).toBeNull();
    expect(await trackOrder(res.reference, "NALEDI@example.com")).not.toBeNull();
    expect(await trackOrder(res.reference, "attacker@example.com")).toBeNull();
    const t = await trackOrder(res.reference, "naledi@example.com");
    expect(t).not.toHaveProperty("customerPhone");
    expect(t).not.toHaveProperty("addressLine1");
    expect(t).not.toHaveProperty("customerEmail");
  });
});
