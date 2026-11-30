import "server-only";
import { randomInt } from "node:crypto";
import { Prisma, type OrderStatus, type Province } from "@prisma/client";
import { prisma } from "../db";
import { env } from "../env";
import { assertCan, type Actor } from "../auth/rbac";
import { hashToken, randomToken, safeEqual } from "../auth/crypto";
import { audit } from "./audit";
import { fulfillStock, releaseStock, reserveStock, lowStockVariants } from "./inventory";
import { UserFacingError } from "./errors";
import { deliveryFeeFor, getSettings } from "./settings";
import { canTransition, isFulfilled } from "@/lib/order-status";
import { checkoutSchema, type CheckoutInput } from "@/lib/validation";
import { variantLabel } from "@/lib/utils";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { sendEmail } from "../email";
import { adminNewOrderEmail, lowStockEmail, orderConfirmationEmail, orderStatusEmail } from "../email/templates";
import { activePaymentProvider } from "../payments";

const REF_ALPHABET = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I/O to avoid confusion

/** Unique, human-friendly, non-sequential reference: QOC-YYMMDD-XXXXXX (SAST date). */
export function generateOrderReference(now = new Date()): string {
  const sast = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const ymd = `${String(sast.getUTCFullYear()).slice(2)}${String(sast.getUTCMonth() + 1).padStart(2, "0")}${String(sast.getUTCDate()).padStart(2, "0")}`;
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `QOC-${ymd}-${suffix}`;
}

export interface PlacedOrder {
  id: string;
  reference: string;
  viewToken: string;
  totalCents: number;
}

/**
 * Places an order request (no online payment).
 * Prices and availability are ALWAYS re-read from the database; client-sent prices are ignored.
 * Stock is reserved atomically inside the same transaction as the order insert.
 */
export async function placeOrder(rawInput: unknown, userId: string | null): Promise<PlacedOrder> {
  const parsed = checkoutSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
    throw new UserFacingError("Please check the highlighted fields.", fields);
  }
  const input: CheckoutInput = parsed.data;

  // Merge duplicate lines and sort by id (consistent lock order prevents deadlocks).
  const merged = new Map<string, number>();
  for (const it of input.items) merged.set(it.variantId, (merged.get(it.variantId) ?? 0) + it.quantity);
  const lines = [...merged.entries()].map(([variantId, quantity]) => ({ variantId, quantity })).sort((a, b) => a.variantId.localeCompare(b.variantId));

  const variants = await prisma.productVariant.findMany({
    where: { id: { in: lines.map((l) => l.variantId) } },
    include: { product: { select: { id: true, name: true, status: true, isAvailable: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } } } } },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  for (const l of lines) {
    const v = byId.get(l.variantId);
    if (!v || !v.isActive || v.product.status !== "ACTIVE" || !v.product.isAvailable) {
      throw new UserFacingError("One or more items in your cart are no longer available. Please review your cart.");
    }
  }

  const items = lines.map((l) => {
    const v = byId.get(l.variantId)!;
    return {
      variantId: v.id,
      productId: v.product.id,
      productName: v.product.name,
      variantLabel: variantLabel(v),
      sku: v.sku,
      imageUrl: v.product.images[0]?.url ?? null,
      unitPriceCents: v.priceCents,
      quantity: l.quantity,
      lineTotalCents: v.priceCents * l.quantity,
    };
  });
  const subtotalCents = items.reduce((s, i) => s + i.lineTotalCents, 0);
  const settings = await getSettings();
  const deliveryFeeCents = deliveryFeeFor(subtotalCents, settings);
  const totalCents = subtotalCents + deliveryFeeCents;
  const viewToken = randomToken(24);
  const provider = activePaymentProvider();

  let order: { id: string; reference: string } | null = null;
  for (let attempt = 0; attempt < 4 && !order; attempt++) {
    try {
      order = await prisma.$transaction(
        async (tx) => {
          const created = await tx.order.create({
            data: {
              reference: generateOrderReference(),
              viewTokenHash: hashToken(viewToken),
              userId,
              paymentMethod: provider.id,
              paymentStatus: provider.collectsPayment ? "AWAITING_PAYMENT" : "NOT_REQUIRED_YET",
              customerName: input.fullName,
              customerEmail: input.email,
              customerPhone: input.phone,
              addressLine1: input.addressLine1,
              addressLine2: input.addressLine2 || null,
              suburb: input.suburb,
              city: input.city,
              province: input.province as Province,
              postalCode: input.postalCode,
              customerNote: input.notes || null,
              subtotalCents,
              deliveryFeeCents,
              totalCents,
              items: { create: items },
              history: { create: { toStatus: "PENDING_CONFIRMATION", note: "Order request received" } },
            },
            select: { id: true, reference: true },
          });
          for (const it of items) await reserveStock(tx, it.variantId, it.quantity, created.id, `${it.productName} (${it.variantLabel})`);
          return created;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15_000 },
      );
    } catch (err) {
      // Retry only on the (astronomically unlikely) reference collision.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002" && String(err.meta?.target).includes("reference")) continue;
      throw err;
    }
  }
  if (!order) throw new Error("Could not allocate an order reference");

  // Callers send notifications after the response via next/server `after()` -> notifyNewOrder().
  return { id: order.id, reference: order.reference, viewToken, totalCents };
}

/** Sends customer confirmation + admin alert (+ low-stock alert). Never throws. */
export async function notifyNewOrder(orderId: string, viewToken: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return;
  const settings = await getSettings();
  const base = env().APP_URL;
  const links = {
    view: `${base}/order/confirmation?ref=${order.reference}&token=${viewToken}`,
    track: `${base}/track`,
  };
  const c = orderConfirmationEmail(order, links, settings.orderInstructions);
  await sendEmail({ to: order.customerEmail, ...c });
  const adminTo = settings.orderNotificationEmail || env().ADMIN_NOTIFICATION_EMAIL;
  if (adminTo) {
    const a = adminNewOrderEmail(order, `${base}/admin/orders/${order.id}`);
    await sendEmail({ to: adminTo, ...a });
    const variantIds = new Set(order.items.map((i) => i.variantId));
    const low = (await lowStockVariants()).filter((v) => variantIds.has(v.id));
    if (low.length) {
      const l = lowStockEmail(low.map((v) => ({ name: v.productName, sku: v.sku, available: v.stockOnHand - v.reserved })), `${base}/admin/inventory`);
      await sendEmail({ to: adminTo, ...l });
    }
  }
}

/** Order confirmation view: requires the secret token issued at checkout (prevents IDOR). */
export async function getOrderForViewToken(reference: string, token: string) {
  if (!reference || !token || token.length > 100) return null;
  const order = await prisma.order.findUnique({ where: { reference }, include: { items: true } });
  if (!order || !safeEqual(order.viewTokenHash, hashToken(token))) return null;
  return order;
}

/** Public order tracking: reference + matching email. Returns no phone number / street address. */
export async function trackOrder(reference: string, email: string) {
  const order = await prisma.order.findUnique({
    where: { reference },
    include: {
      items: { select: { productName: true, variantLabel: true, quantity: true, lineTotalCents: true, imageUrl: true } },
      history: { orderBy: { createdAt: "asc" }, select: { toStatus: true, note: true, createdAt: true } },
    },
  });
  if (!order || order.customerEmail.toLowerCase() !== email.toLowerCase()) return null;
  return {
    reference: order.reference,
    status: order.status,
    createdAt: order.createdAt,
    customerFirstName: order.customerName.split(" ")[0],
    city: order.city,
    province: order.province,
    subtotalCents: order.subtotalCents,
    deliveryFeeCents: order.deliveryFeeCents,
    totalCents: order.totalCents,
    courier: order.courier,
    trackingNumber: order.trackingNumber,
    items: order.items,
    history: order.history,
  };
}

export interface StatusUpdateInput {
  orderId: string;
  status: OrderStatus;
  note?: string | null;
  courier?: string | null;
  trackingNumber?: string | null;
}

/** Moves an order through its lifecycle and applies the inventory policy. */
export async function updateOrderStatus(actor: Actor, input: StatusUpdateInput) {
  assertCan(actor, "orders:write");
  const result = await prisma.$transaction(async (tx) => {
    // Row lock: two staff members cannot process the same transition twice.
    const locked = await tx.$queryRaw<Array<{ status: OrderStatus }>>`SELECT "status" FROM "Order" WHERE "id" = ${input.orderId} FOR UPDATE`;
    if (locked.length === 0) throw new UserFacingError("Order not found");
    const from = locked[0].status;
    const to = input.status;
    if (from === to) throw new UserFacingError(`Order is already ${ORDER_STATUS_LABELS[to].toLowerCase()}.`);
    if (!canTransition(from, to)) throw new UserFacingError(`Cannot change an order from "${ORDER_STATUS_LABELS[from]}" to "${ORDER_STATUS_LABELS[to]}".`);

    const items = await tx.orderItem.findMany({ where: { orderId: input.orderId }, select: { variantId: true, quantity: true } });
    const stockLines = items.filter((i): i is { variantId: string; quantity: number } => !!i.variantId).sort((a, b) => a.variantId.localeCompare(b.variantId));

    if (to === "CANCELLED") {
      for (const i of stockLines) await releaseStock(tx, i.variantId, i.quantity, input.orderId, actor.id);
    } else if (isFulfilled(to) && !isFulfilled(from)) {
      for (const i of stockLines) await fulfillStock(tx, i.variantId, i.quantity, input.orderId, actor.id);
    }

    const now = new Date();
    const order = await tx.order.update({
      where: { id: input.orderId },
      data: {
        status: to,
        ...(to === "CONFIRMED" ? { confirmedAt: now } : {}),
        ...(to === "SHIPPED" ? { shippedAt: now } : {}),
        ...(to === "DELIVERED" ? { deliveredAt: now, ...(from !== "SHIPPED" ? { shippedAt: now } : {}) } : {}),
        ...(to === "CANCELLED" ? { cancelledAt: now } : {}),
        ...(input.courier !== undefined && input.courier !== null && input.courier !== "" ? { courier: input.courier } : {}),
        ...(input.trackingNumber ? { trackingNumber: input.trackingNumber } : {}),
        history: { create: { fromStatus: from, toStatus: to, note: input.note || null, actorId: actor.id } },
      },
    });
    await audit(tx, { actorId: actor.id, action: "order.status_change", entityType: "Order", entityId: order.id, metadata: { reference: order.reference, from, to } });
    return order;
  });

  return result;
}

export async function sendStatusEmail(order: { customerName: string; customerEmail: string; reference: string; status: OrderStatus; courier: string | null; trackingNumber: string | null }, note?: string | null) {
  const m = orderStatusEmail(order.customerName, order.reference, order.status, `${env().APP_URL}/track`, note, { courier: order.courier, number: order.trackingNumber });
  await sendEmail({ to: order.customerEmail, ...m });
}

export async function addOrderNote(actor: Actor, orderId: string, body: string) {
  assertCan(actor, "orders:write");
  const text = body.trim();
  if (!text || text.length > 2000) throw new UserFacingError("Note must be between 1 and 2000 characters.");
  const note = await prisma.orderNote.create({ data: { orderId, body: text, authorId: actor.id } });
  await audit(prisma, { actorId: actor.id, action: "order.note_add", entityType: "Order", entityId: orderId });
  return note;
}

export async function listOrders(actor: Actor, opts: { q?: string; status?: OrderStatus | ""; page?: number; pageSize?: number }) {
  assertCan(actor, "orders:read");
  const pageSize = opts.pageSize ?? 20;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.OrderWhereInput = {
    ...(opts.status ? { status: opts.status } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" } },
            { customerName: { contains: q, mode: "insensitive" } },
            { customerEmail: { contains: q, mode: "insensitive" } },
            { customerPhone: { contains: q.replace(/\s/g, "") } },
          ],
        }
      : {}),
  };
  const [orders, total] = await Promise.all([
    prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { _count: { select: { items: true } } } }),
    prisma.order.count({ where }),
  ]);
  return { orders, total, page, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getOrderForAdmin(actor: Actor, id: string) {
  assertCan(actor, "orders:read");
  return prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      user: { select: { id: true, name: true, email: true } },
      notes: { orderBy: { createdAt: "desc" }, include: { author: { select: { name: true } } } },
      history: { orderBy: { createdAt: "asc" }, include: { actor: { select: { name: true } } } },
    },
  });
}
