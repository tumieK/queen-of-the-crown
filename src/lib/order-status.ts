import type { OrderStatus } from "@prisma/client";

/**
 * Order lifecycle state machine.
 *
 * Inventory policy (see docs/ARCHITECTURE.md):
 *  - Order submitted (PENDING_CONFIRMATION) -> stock RESERVED (available drops, on-hand unchanged)
 *  - Order enters SHIPPED/DELIVERED          -> reserved stock DEDUCTED from on-hand (fulfilled)
 *  - Order CANCELLED before shipping        -> reservation RELEASED
 *  - Shipped/delivered orders cannot be cancelled (returns handled manually via stock adjustments)
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_CONFIRMATION: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "CANCELLED"],
  PROCESSING: ["READY_FOR_DISPATCH", "SHIPPED", "CANCELLED"],
  READY_FOR_DISPATCH: ["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const FULFILLED_STATUSES: OrderStatus[] = ["SHIPPED", "DELIVERED"];
export const OPEN_STATUSES: OrderStatus[] = ["PENDING_CONFIRMATION", "CONFIRMED", "PROCESSING", "READY_FOR_DISPATCH", "SHIPPED"];
export const IN_PROGRESS_STATUSES: OrderStatus[] = ["CONFIRMED", "PROCESSING", "READY_FOR_DISPATCH", "SHIPPED"];

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function isFulfilled(status: OrderStatus): boolean {
  return FULFILLED_STATUSES.includes(status);
}

/** Customer-facing progress steps for the tracking timeline. */
export const TRACKING_STEPS: OrderStatus[] = ["PENDING_CONFIRMATION", "CONFIRMED", "PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "DELIVERED"];
