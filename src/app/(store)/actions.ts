"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { subscribe } from "@/server/services/newsletter";
import { placeOrder, notifyNewOrder, trackOrder } from "@/server/services/orders";
import { UserFacingError } from "@/server/services/errors";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientFingerprint } from "@/server/request";
import { getCurrentUser } from "@/server/auth/session";
import { trackOrderSchema } from "@/lib/validation";

export interface ActionState {
  ok?: boolean;
  error?: string | null;
  message?: string | null;
  fields?: Record<string, string>;
}

export async function newsletterAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const fp = await clientFingerprint();
  const rl = await rateLimit(`newsletter:${fp}`, 5, 3600);
  if (!rl.allowed) return { error: "Too many attempts. Please try again later." };
  // Honeypot field: bots fill hidden inputs.
  if (form.get("company")) return { ok: true, message: "Welcome to the royal family! 👑" };
  try {
    await subscribe(String(form.get("email") ?? ""));
    return { ok: true, message: "Welcome to the royal family! Check your inbox for exclusive offers. 👑" };
  } catch (e) {
    return { error: e instanceof UserFacingError ? e.message : "Something went wrong. Please try again." };
  }
}

export async function placeOrderAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const fp = await clientFingerprint();
  const rl = await rateLimit(`checkout:${fp}`, 8, 3600);
  if (!rl.allowed) return { error: "Too many order attempts from this device. Please try again later or contact us." };

  let items: unknown = [];
  try {
    items = JSON.parse(String(form.get("items") ?? "[]"));
  } catch {
    return { error: "Your bag could not be read. Please refresh and try again." };
  }
  const input = {
    fullName: form.get("fullName"),
    email: form.get("email"),
    phone: form.get("phone"),
    addressLine1: form.get("addressLine1"),
    addressLine2: form.get("addressLine2") ?? "",
    suburb: form.get("suburb"),
    city: form.get("city"),
    province: form.get("province"),
    postalCode: form.get("postalCode"),
    notes: form.get("notes") ?? "",
    acceptTerms: form.get("acceptTerms"),
    items,
  };
  const user = await getCurrentUser();
  let result;
  try {
    result = await placeOrder(input, user && user.role === "CUSTOMER" ? user.id : null);
  } catch (e) {
    if (e instanceof UserFacingError) return { error: e.message, fields: e.fields };
    console.error("[checkout] order failed:", e instanceof Error ? e.name : "unknown");
    return { error: "We couldn't place your order right now. Please try again in a moment." };
  }
  const { id, reference, viewToken } = result;
  after(() => notifyNewOrder(id, viewToken));
  revalidatePath("/", "layout");
  redirect(`/order/confirmation?ref=${encodeURIComponent(reference)}&token=${encodeURIComponent(viewToken)}`);
}

export type TrackState = ActionState & { order?: Awaited<ReturnType<typeof trackOrder>> };

export async function trackOrderAction(_prev: TrackState, form: FormData): Promise<TrackState> {
  const fp = await clientFingerprint();
  const rl = await rateLimit(`track:${fp}`, 15, 900);
  if (!rl.allowed) return { error: "Too many lookups. Please wait a few minutes and try again." };
  const parsed = trackOrderSchema.safeParse({ reference: form.get("reference"), email: form.get("email") });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { error: "Please check your details.", fields };
  }
  const order = await trackOrder(parsed.data.reference, parsed.data.email);
  if (!order) return { error: "We couldn't find an order matching that reference and email address." };
  return { ok: true, order };
}
