"use client";
import { useEffect } from "react";
import { cart } from "./cart-store";
/** Empties the bag once an order has been successfully placed. */
export function ClearCart() {
  useEffect(() => {
    cart.clear();
    window.scrollTo({ top: 0 });
  }, []);
  return null;
}
