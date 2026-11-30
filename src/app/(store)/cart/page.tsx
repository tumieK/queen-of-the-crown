import type { Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";
export const metadata: Metadata = { title: "Your Bag", robots: { index: false } };
export default function CartPage() {
  return (
    <div className="container-luxe py-12 sm:py-16">
      <h1 className="mb-10 text-5xl">Your Bag</h1>
      <CartView />
    </div>
  );
}
