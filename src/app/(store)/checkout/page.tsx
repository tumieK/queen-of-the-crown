import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutForm } from "@/components/cart/checkout-form";
import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  const profile = user ? await prisma.user.findUnique({ where: { id: user.id }, select: { name: true, email: true, phone: true, addresses: { where: { isDefault: true }, take: 1 } } }) : null;
  const addr = profile?.addresses[0];
  return (
    <div className="container-luxe py-12 sm:py-16">
      <p className="eyebrow mb-3">Secure order request</p>
      <h1 className="text-5xl">Checkout</h1>
      {!user && (
        <p className="mt-3 text-sm text-muted">
          Checking out as a guest. <Link href="/login?next=/checkout" className="underline underline-offset-4 hover:text-gold-deep">Sign in</Link> to track orders in your account.
        </p>
      )}
      <div className="mt-10">
        <CheckoutForm
          defaults={{
            fullName: profile?.name ?? "",
            email: profile?.email ?? "",
            phone: profile?.phone ?? addr?.phone ?? "",
            addressLine1: addr?.line1 ?? "",
            addressLine2: addr?.line2 ?? "",
            suburb: addr?.suburb ?? "",
            city: addr?.city ?? "",
            province: addr?.province ?? "",
            postalCode: addr?.postalCode ?? "",
          }}
        />
      </div>
    </div>
  );
}
