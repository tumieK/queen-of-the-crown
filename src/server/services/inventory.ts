import "server-only";
import type { InventoryReason } from "@prisma/client";
import { prisma, type Tx } from "../db";
import { assertCan, type Actor } from "../auth/rbac";
import { audit } from "./audit";
import { InsufficientStockError, UserFacingError } from "./errors";
import { stockAdjustSchema } from "@/lib/validation";
import type { z } from "zod";

interface StockRow {
  stockOnHand: number;
  reserved: number;
}

async function logMovement(
  tx: Tx,
  data: { variantId: string; reason: InventoryReason; onHandDelta: number; reservedDelta: number; row: StockRow; orderId?: string; actorId?: string | null; note?: string | null },
) {
  await tx.inventoryMovement.create({
    data: {
      variantId: data.variantId,
      reason: data.reason,
      onHandDelta: data.onHandDelta,
      reservedDelta: data.reservedDelta,
      onHandAfter: data.row.stockOnHand,
      reservedAfter: data.row.reserved,
      orderId: data.orderId,
      actorId: data.actorId ?? null,
      note: data.note ?? null,
    },
  });
}

/**
 * Atomically reserves stock. The conditional UPDATE is evaluated under a row lock,
 * so concurrent orders can never reserve more than (stockOnHand - reserved).
 */
export async function reserveStock(tx: Tx, variantId: string, qty: number, orderId: string, label?: string): Promise<void> {
  const rows = await tx.$queryRaw<StockRow[]>`
    UPDATE "ProductVariant" SET "reserved" = "reserved" + ${qty}, "updatedAt" = now()
    WHERE "id" = ${variantId} AND "isActive" = true AND ("stockOnHand" - "reserved") >= ${qty}
    RETURNING "stockOnHand", "reserved"`;
  if (rows.length === 0) {
    const v = await tx.productVariant.findUnique({ where: { id: variantId }, select: { stockOnHand: true, reserved: true } });
    throw new InsufficientStockError(variantId, v ? Math.max(0, v.stockOnHand - v.reserved) : 0, label);
  }
  await logMovement(tx, { variantId, reason: "ORDER_RESERVED", onHandDelta: 0, reservedDelta: qty, row: rows[0], orderId });
}

/** Releases a reservation (order cancelled before shipping). */
export async function releaseStock(tx: Tx, variantId: string, qty: number, orderId: string, actorId?: string | null): Promise<void> {
  const rows = await tx.$queryRaw<StockRow[]>`
    UPDATE "ProductVariant" SET "reserved" = "reserved" - ${qty}, "updatedAt" = now()
    WHERE "id" = ${variantId} AND "reserved" >= ${qty}
    RETURNING "stockOnHand", "reserved"`;
  if (rows.length === 0) throw new Error(`Reservation inconsistency on variant ${variantId}`);
  await logMovement(tx, { variantId, reason: "ORDER_RELEASED", onHandDelta: 0, reservedDelta: -qty, row: rows[0], orderId, actorId });
}

/** Converts a reservation into a physical deduction (order shipped). */
export async function fulfillStock(tx: Tx, variantId: string, qty: number, orderId: string, actorId?: string | null): Promise<void> {
  const rows = await tx.$queryRaw<StockRow[]>`
    UPDATE "ProductVariant" SET "reserved" = "reserved" - ${qty}, "stockOnHand" = "stockOnHand" - ${qty}, "updatedAt" = now()
    WHERE "id" = ${variantId} AND "reserved" >= ${qty} AND "stockOnHand" >= ${qty}
    RETURNING "stockOnHand", "reserved"`;
  if (rows.length === 0) throw new Error(`Reservation inconsistency on variant ${variantId}`);
  await logMovement(tx, { variantId, reason: "ORDER_FULFILLED", onHandDelta: -qty, reservedDelta: -qty, row: rows[0], orderId, actorId });
}

/** Sets initial stock for a newly created variant (inside product creation). */
export async function recordInitialStock(tx: Tx, variantId: string, qty: number, actorId: string): Promise<void> {
  if (qty <= 0) return;
  await logMovement(tx, { variantId, reason: "INITIAL_STOCK", onHandDelta: qty, reservedDelta: 0, row: { stockOnHand: qty, reserved: 0 }, actorId });
}

export type StockAdjustInput = z.input<typeof stockAdjustSchema>;

/** Manual stock changes by staff (restock, corrections, damaged goods, stock-take). */
export async function adjustStock(actor: Actor, input: StockAdjustInput, db = prisma) {
  assertCan(actor, "inventory:write");
  const data = stockAdjustSchema.parse(input);
  return db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<StockRow[]>`SELECT "stockOnHand", "reserved" FROM "ProductVariant" WHERE "id" = ${data.variantId} FOR UPDATE`;
    if (locked.length === 0) throw new UserFacingError("Variant not found");
    const current = locked[0];
    let delta: number;
    let reason: InventoryReason;
    switch (data.type) {
      case "RESTOCK":
      case "MANUAL_INCREASE":
        if (data.quantity < 1) throw new UserFacingError("Quantity must be at least 1");
        delta = data.quantity;
        reason = data.type;
        break;
      case "MANUAL_DECREASE":
      case "DAMAGED":
        if (data.quantity < 1) throw new UserFacingError("Quantity must be at least 1");
        delta = -data.quantity;
        reason = data.type;
        break;
      case "SET":
        delta = data.quantity - current.stockOnHand;
        reason = delta >= 0 ? "MANUAL_INCREASE" : "MANUAL_DECREASE";
        break;
    }
    const newOnHand = current.stockOnHand + delta;
    if (newOnHand < current.reserved) {
      throw new UserFacingError(`Cannot reduce stock below ${current.reserved} — that many units are reserved for open orders.`);
    }
    if (delta === 0) return { stockOnHand: current.stockOnHand, reserved: current.reserved };
    const updated = await tx.productVariant.update({
      where: { id: data.variantId },
      data: { stockOnHand: newOnHand },
      select: { stockOnHand: true, reserved: true, sku: true },
    });
    await logMovement(tx, { variantId: data.variantId, reason, onHandDelta: delta, reservedDelta: 0, row: updated, actorId: actor.id, note: data.note ?? null });
    await audit(tx, { actorId: actor.id, action: "inventory.adjust", entityType: "ProductVariant", entityId: data.variantId, metadata: { sku: updated.sku, type: data.type, delta, onHandAfter: updated.stockOnHand } });
    return { stockOnHand: updated.stockOnHand, reserved: updated.reserved };
  });
}

export function available(v: StockRow): number {
  return Math.max(0, v.stockOnHand - v.reserved);
}

/** Variants at or below their low-stock threshold (excluding archived products). */
export async function lowStockVariants(limit = 50) {
  const rows = await prisma.$queryRaw<Array<{ id: string; sku: string; productId: string; productName: string; stockOnHand: number; reserved: number; lowStockThreshold: number; lengthInches: number | null; colour: string | null }>>`
    SELECT v."id", v."sku", v."productId", p."name" AS "productName", v."stockOnHand", v."reserved", v."lowStockThreshold", v."lengthInches", v."colour"
    FROM "ProductVariant" v JOIN "Product" p ON p."id" = v."productId"
    WHERE v."isActive" = true AND p."status" <> 'ARCHIVED' AND (v."stockOnHand" - v."reserved") <= v."lowStockThreshold"
    ORDER BY (v."stockOnHand" - v."reserved") ASC, p."name" ASC
    LIMIT ${limit}`;
  return rows;
}
