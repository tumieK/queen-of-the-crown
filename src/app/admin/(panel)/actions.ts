"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { OrderStatus, ProductStatus } from "@prisma/client";
import { requireStaff, endSession } from "@/server/auth/session";
import type { Permission } from "@/server/auth/rbac";
import { AuthorizationError } from "@/server/auth/rbac";
import { UserFacingError } from "@/server/services/errors";
import * as products from "@/server/services/products";
import * as categories from "@/server/services/categories";
import { adjustStock } from "@/server/services/inventory";
import { updateOrderStatus, addOrderNote, sendStatusEmail } from "@/server/services/orders";
import { setCustomerDisabled } from "@/server/services/customers";
import { updateSettings } from "@/server/services/settings";
import { createTestimonial, deleteTestimonial, toggleTestimonial } from "@/server/services/testimonials";
import { storeImage } from "@/server/storage";
import { ImageValidationError, MAX_UPLOAD_BYTES } from "@/server/storage/image-processing";
import { prisma } from "@/server/db";
import { fieldErrors } from "@/lib/validation";
import { ORDER_STATUSES } from "@/lib/constants";

export interface AdminState {
  ok?: boolean;
  error?: string | null;
  message?: string | null;
  fields?: Record<string, string>;
}

/** Runs an admin mutation: authorise → execute → map errors to safe messages. */
async function run(permission: Permission, fn: (actor: Awaited<ReturnType<typeof requireStaff>>) => Promise<AdminState | void>): Promise<AdminState> {
  const actor = await requireStaff(permission);
  try {
    return (await fn(actor)) ?? { ok: true };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
    if (e instanceof z.ZodError) return { error: "Please correct the highlighted fields.", fields: fieldErrors(e) };
    if (e instanceof UserFacingError) return { error: e.message, fields: e.fields };
    if (e instanceof AuthorizationError) return { error: e.message };
    console.error("[admin] action failed:", e instanceof Error ? e.name + ": " + e.message.slice(0, 200) : "unknown");
    return { error: "Something went wrong. Please try again." };
  }
}

const refreshStore = () => revalidatePath("/", "layout"); // admin changes show on the storefront immediately

async function filesFrom(form: FormData, key: string) {
  const files = form.getAll(key).filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > 12) throw new UserFacingError("Upload at most 12 images at a time.");
  for (const f of files) if (f.size > MAX_UPLOAD_BYTES) throw new UserFacingError(`${f.name.slice(0, 60)} is larger than 8 MB.`);
  return Promise.all(files.map(async (f) => ({ name: f.name, buffer: Buffer.from(await f.arrayBuffer()) })));
}

export async function adminLogoutAction() {
  await endSession();
  redirect("/admin/login");
}

// ─── Products ───
export async function saveProductAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("products:write", async (actor) => {
    const id = String(form.get("id") ?? "") || null;
    let payload: unknown;
    try {
      payload = JSON.parse(String(form.get("payload") ?? "{}"));
    } catch {
      throw new UserFacingError("Invalid form data");
    }
    const product = id ? await products.updateProduct(actor, id, payload) : await products.createProduct(actor, payload);
    const images = await filesFrom(form, "images");
    if (images.length) await products.addProductImages(actor, product.id, images);
    refreshStore();
    if (!id) redirect(`/admin/products/${product.id}?created=1`);
    return { ok: true, message: "Product saved. Changes are live on the store." };
  });
}

export async function uploadImagesAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("products:write", async (actor) => {
    const productId = String(form.get("productId"));
    const files = await filesFrom(form, "images");
    if (!files.length) throw new UserFacingError("Choose at least one image.");
    await products.addProductImages(actor, productId, files, String(form.get("alt") ?? "") || undefined);
    refreshStore();
    return { ok: true, message: `${files.length} image${files.length === 1 ? "" : "s"} uploaded and optimised.` };
  });
}

export async function replaceImageAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("products:write", async (actor) => {
    const [file] = await filesFrom(form, "image");
    if (!file) throw new UserFacingError("Choose an image.");
    await products.replaceProductImage(actor, String(form.get("imageId")), file);
    refreshStore();
    return { ok: true, message: "Image replaced." };
  });
}

export async function imageCommandAction(form: FormData): Promise<void> {
  await run("products:write", async (actor) => {
    const imageId = String(form.get("imageId"));
    const cmd = String(form.get("cmd"));
    if (cmd === "delete") await products.deleteProductImage(actor, imageId);
    else if (cmd === "up" || cmd === "down") await products.moveProductImage(actor, imageId, cmd);
    else if (cmd === "alt") await products.updateImageAlt(actor, imageId, String(form.get("alt") ?? ""));
    refreshStore();
  });
}

export async function productStatusAction(form: FormData): Promise<void> {
  const res = await run("products:write", async (actor) => {
    const status = String(form.get("status")) as ProductStatus;
    if (!["DRAFT", "ACTIVE", "ARCHIVED"].includes(status)) throw new UserFacingError("Invalid status");
    await products.setProductStatus(actor, String(form.get("productId")), status);
    refreshStore();
  });
  if (res.error) redirect(`/admin/products/${String(form.get("productId"))}?error=${encodeURIComponent(res.error)}`);
}

export async function deleteProductAction(form: FormData): Promise<void> {
  const id = String(form.get("productId"));
  const res = await run("products:write", async (actor) => {
    await products.deleteProduct(actor, id);
    refreshStore();
  });
  if (res.error) redirect(`/admin/products/${id}?error=${encodeURIComponent(res.error)}`);
  redirect("/admin/products?deleted=1");
}

// ─── Categories ───
export async function saveCategoryAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("categories:write", async (actor) => {
    const id = String(form.get("id") ?? "") || null;
    const [image] = await filesFrom(form, "image");
    await categories.saveCategory(
      actor,
      id,
      { name: form.get("name"), slug: form.get("slug") ?? "", description: form.get("description") ?? "", sortOrder: form.get("sortOrder") ?? 0, isActive: form.get("isActive") === "on" },
      image ?? null,
    );
    refreshStore();
    return { ok: true, message: id ? "Category updated." : "Category created." };
  });
}

export async function deleteCategoryAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("categories:write", async (actor) => {
    await categories.deleteCategory(actor, String(form.get("id")));
    refreshStore();
    return { ok: true, message: "Category deleted." };
  });
}

// ─── Inventory ───
export async function adjustStockAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("inventory:write", async (actor) => {
    const res = await adjustStock(actor, { variantId: String(form.get("variantId")), type: String(form.get("type")) as "RESTOCK", quantity: Number(form.get("quantity")), note: String(form.get("note") ?? "") || undefined });
    refreshStore();
    return { ok: true, message: `Stock updated: ${res.stockOnHand} on hand, ${res.stockOnHand - res.reserved} available.` };
  });
}

// ─── Orders ───
export async function updateOrderStatusAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("orders:write", async (actor) => {
    const status = String(form.get("status")) as OrderStatus;
    if (!ORDER_STATUSES.includes(status)) throw new UserFacingError("Invalid status");
    const note = String(form.get("note") ?? "").trim().slice(0, 500) || null;
    const order = await updateOrderStatus(actor, {
      orderId: String(form.get("orderId")),
      status,
      note,
      courier: String(form.get("courier") ?? "").trim().slice(0, 60) || null,
      trackingNumber: String(form.get("trackingNumber") ?? "").trim().slice(0, 60) || null,
    });
    if (form.get("notify") === "on") after(() => sendStatusEmail(order, note));
    refreshStore();
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Order updated." };
  });
}

export async function addOrderNoteAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("orders:write", async (actor) => {
    await addOrderNote(actor, String(form.get("orderId")), String(form.get("body") ?? ""));
    revalidatePath(`/admin/orders/${String(form.get("orderId"))}`);
    return { ok: true, message: "Note added." };
  });
}

// ─── Customers ───
export async function toggleCustomerAction(form: FormData): Promise<void> {
  await run("customers:write", async (actor) => {
    await setCustomerDisabled(actor, String(form.get("userId")), form.get("disable") === "1");
    revalidatePath(`/admin/customers/${String(form.get("userId"))}`);
  });
}

// ─── Settings & content ───
export async function saveSettingsAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("settings:write", async (actor) => {
    const keys = ["contactEmail", "contactPhone", "whatsappNumber", "orderNotificationEmail", "deliveryFee", "freeDeliveryThreshold", "defaultLowStockThreshold", "heroHeadline", "heroSubheadline", "announcement", "instagramUrl", "tiktokUrl", "facebookUrl", "orderInstructions"];
    await updateSettings(actor, Object.fromEntries(keys.map((k) => [k, String(form.get(k) ?? "")])) as never);
    // Store photography slots: hero, boutique interior, brand story
    const slots = [["heroImage", "heroImageUrl", "removeHero"], ["boutiqueImage", "boutiqueImageUrl", "removeBoutique"], ["storyImage", "storyImageUrl", "removeStory"]] as const;
    for (const [field, column, remove] of slots) {
      const [file] = await filesFrom(form, field);
      if (file) {
        try {
          const stored = await storeImage(file.buffer, "site");
          await prisma.storeSettings.update({ where: { id: "store" }, data: { [column]: stored.url } });
        } catch (e) {
          if (e instanceof ImageValidationError) throw new UserFacingError(e.message);
          throw e;
        }
      } else if (form.get(remove) === "on") {
        await prisma.storeSettings.update({ where: { id: "store" }, data: { [column]: null } });
      }
    }
    refreshStore();
    return { ok: true, message: "Settings saved." };
  });
}

export async function testimonialAction(_p: AdminState, form: FormData): Promise<AdminState> {
  return run("content:write", async (actor) => {
    const cmd = String(form.get("cmd") ?? "create");
    const id = String(form.get("id") ?? "");
    if (cmd === "delete") await deleteTestimonial(actor, id);
    else if (cmd === "toggle") await toggleTestimonial(actor, id);
    else await createTestimonial(actor, { author: form.get("author"), location: form.get("location") ?? "", quote: form.get("quote"), rating: form.get("rating") ?? 5 });
    refreshStore();
    return { ok: true, message: "Testimonials updated." };
  });
}
