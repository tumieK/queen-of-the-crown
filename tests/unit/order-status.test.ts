import { describe, expect, it } from "vitest";
import { canTransition, isFulfilled, ORDER_TRANSITIONS } from "@/lib/order-status";
import { ORDER_STATUSES } from "@/lib/constants";

describe("order state machine", () => {
  it("allows the normal lifecycle", () => {
    expect(canTransition("PENDING_CONFIRMATION", "CONFIRMED")).toBe(true);
    expect(canTransition("CONFIRMED", "PROCESSING")).toBe(true);
    expect(canTransition("PROCESSING", "READY_FOR_DISPATCH")).toBe(true);
    expect(canTransition("READY_FOR_DISPATCH", "SHIPPED")).toBe(true);
    expect(canTransition("SHIPPED", "DELIVERED")).toBe(true);
  });
  it("blocks invalid transitions", () => {
    expect(canTransition("PENDING_CONFIRMATION", "SHIPPED")).toBe(false);
    expect(canTransition("SHIPPED", "CANCELLED")).toBe(false);
    expect(canTransition("DELIVERED", "PENDING_CONFIRMATION")).toBe(false);
    expect(canTransition("CANCELLED", "CONFIRMED")).toBe(false);
  });
  it("terminal states have no exits", () => {
    expect(ORDER_TRANSITIONS.DELIVERED).toEqual([]);
    expect(ORDER_TRANSITIONS.CANCELLED).toEqual([]);
  });
  it("every status is covered", () => {
    for (const s of ORDER_STATUSES) expect(ORDER_TRANSITIONS[s]).toBeDefined();
  });
  it("fulfilled = shipped or delivered", () => {
    expect(isFulfilled("SHIPPED")).toBe(true);
    expect(isFulfilled("DELIVERED")).toBe(true);
    expect(isFulfilled("READY_FOR_DISPATCH")).toBe(false);
  });
});
