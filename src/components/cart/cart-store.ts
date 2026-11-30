"use client";
import { useSyncExternalStore } from "react";
import { MAX_CART_LINES, MAX_QTY_PER_LINE } from "@/lib/constants";

/**
 * Client cart persisted in localStorage (survives navigation and return visits).
 * Holds only variant IDs, quantities and a display snapshot. Prices & stock are
 * ALWAYS re-validated by the server (/api/cart/validate and at checkout).
 */
export interface CartLine {
  variantId: string;
  quantity: number;
  name: string;
  slug: string;
  label: string;
  image: string | null;
  priceCents: number;
  maxAvailable: number;
}

interface CartState {
  lines: CartLine[];
  drawerOpen: boolean;
  bump: number; // increments on add -> drives the cart badge animation
}

const KEY = "qotc_cart_v1";
let state: CartState = { lines: [], drawerOpen: false, bump: 0 };
let hydrated = false;
const listeners = new Set<() => void>();

function load() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CartLine[];
      if (Array.isArray(parsed)) {
        state = {
          ...state,
          lines: parsed
            .filter((l) => typeof l?.variantId === "string" && Number.isInteger(l.quantity) && l.quantity > 0)
            .slice(0, MAX_CART_LINES)
            .map((l) => ({ ...l, quantity: Math.min(l.quantity, MAX_QTY_PER_LINE) })),
        };
      }
    }
  } catch {
    /* corrupted storage – start empty */
  }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      hydrated = false;
      load();
      emit();
    }
  });
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state.lines));
  } catch {
    /* storage full or blocked */
  }
}

function emit() {
  for (const l of listeners) l();
}

function set(next: Partial<CartState>, save = true) {
  state = { ...state, ...next };
  if (save) persist();
  emit();
}

export const cart = {
  add(line: Omit<CartLine, "quantity">, qty = 1): { ok: boolean; message?: string } {
    load();
    const existing = state.lines.find((l) => l.variantId === line.variantId);
    const current = existing?.quantity ?? 0;
    const limit = Math.min(line.maxAvailable, MAX_QTY_PER_LINE);
    if (limit <= 0) return { ok: false, message: "This item is out of stock." };
    if (current + qty > limit) {
      const allowed = Math.max(0, limit - current);
      if (allowed === 0) return { ok: false, message: `You already have the maximum available (${limit}) in your bag.` };
      qty = allowed;
    }
    if (!existing && state.lines.length >= MAX_CART_LINES) return { ok: false, message: "Your bag is full." };
    const lines = existing
      ? state.lines.map((l) => (l.variantId === line.variantId ? { ...l, ...line, quantity: l.quantity + qty } : l))
      : [...state.lines, { ...line, quantity: qty }];
    set({ lines, drawerOpen: true, bump: state.bump + 1 });
    return { ok: true };
  },
  setQuantity(variantId: string, quantity: number) {
    load();
    const lines = state.lines
      .map((l) => (l.variantId === variantId ? { ...l, quantity: Math.max(0, Math.min(quantity, Math.min(l.maxAvailable, MAX_QTY_PER_LINE))) } : l))
      .filter((l) => l.quantity > 0);
    set({ lines });
  },
  remove(variantId: string) {
    load();
    set({ lines: state.lines.filter((l) => l.variantId !== variantId) });
  },
  /** Apply server truth (prices, availability) to the local snapshot. */
  reconcile(updates: Array<{ variantId: string; unavailable: boolean; available?: number; priceCents?: number }>) {
    load();
    const byId = new Map(updates.map((u) => [u.variantId, u]));
    const lines = state.lines.map((l) => {
      const u = byId.get(l.variantId);
      if (!u || u.unavailable) return { ...l, maxAvailable: 0 };
      return { ...l, maxAvailable: u.available ?? l.maxAvailable, priceCents: u.priceCents ?? l.priceCents };
    });
    set({ lines });
  },
  clear() {
    load();
    set({ lines: [] });
  },
  openDrawer(open: boolean) {
    load();
    set({ drawerOpen: open }, false);
  },
};

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const SERVER_STATE: CartState = { lines: [], drawerOpen: false, bump: 0 };

export function useCart(): CartState & { count: number; subtotalCents: number; ready: boolean } {
  const s = useSyncExternalStore(subscribe, () => (load(), state), () => SERVER_STATE);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return {
    ...s,
    ready,
    count: s.lines.reduce((n, l) => n + l.quantity, 0),
    subtotalCents: s.lines.reduce((n, l) => n + l.priceCents * l.quantity, 0),
  };
}
