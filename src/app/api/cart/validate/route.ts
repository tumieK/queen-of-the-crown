import { NextResponse } from "next/server";
import { cartSchema } from "@/lib/validation";
import { validateCart } from "@/server/services/catalog";
import { getSettings, deliveryFeeFor } from "@/server/services/settings";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientFingerprint } from "@/server/request";

/** POST /api/cart/validate — re-prices a cart from the database. Origin-checked in middleware. */
export async function POST(req: Request) {
  const rl = await rateLimit(`cart:${await clientFingerprint()}`, 120, 300);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = cartSchema.safeParse((body as { items?: unknown })?.items);
  if (!parsed.success) return NextResponse.json({ error: "Invalid cart" }, { status: 400 });
  const [lines, settings] = await Promise.all([validateCart(parsed.data), getSettings()]);
  const subtotalCents = lines.reduce((s, l) => s + (l.unavailable ? 0 : l.priceCents * Math.min(l.quantity, l.available)), 0);
  const deliveryFeeCents = deliveryFeeFor(subtotalCents, settings);
  return NextResponse.json(
    { lines, subtotalCents, deliveryFeeCents, totalCents: subtotalCents + deliveryFeeCents, freeDeliveryThresholdCents: settings.freeDeliveryThresholdCents },
    { headers: { "Cache-Control": "no-store" } },
  );
}
