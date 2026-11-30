import { z } from "zod";
import { PROVINCES, TEXTURES, MAX_QTY_PER_LINE, MAX_CART_LINES } from "./constants";
import { parseRandsToCents } from "./money";

const trimmed = (max: number) => z.string().trim().max(max);
const required = (label: string, max: number) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email({ message: "Enter a valid email address" }));

// South African phone numbers: 0XX XXX XXXX or +27 XX XXX XXXX
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .refine((v) => /^(\+27|0)[1-8]\d{8}$/.test(v), "Enter a valid South African phone number");

export const postalCodeSchema = z.string().trim().regex(/^\d{4}$/, "Postal code must be 4 digits");

export const PASSWORD_MIN = 10;
const COMMON_PASSWORDS = new Set(["password123", "1234567890", "qwertyuiop", "password1!", "iloveyou12", "letmein123", "welcome123", "queenofthecrown"]);

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`)
  .max(128, "Password is too long")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password must contain letters and at least one number")
  .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), "This password is too common");

export const registerSchema = z
  .object({
    name: required("Name", 100),
    email: emailSchema,
    phone: z.union([z.literal(""), phoneSchema]).optional(),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" })
  .refine((d) => !d.password.toLowerCase().includes(d.email.split("@")[0]) || d.email.split("@")[0].length < 4, {
    path: ["password"],
    message: "Password must not contain your email address",
  });

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Password is required").max(128) });

export const resetPasswordSchema = z
  .object({ token: z.string().min(20).max(200), password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

export const cartItemSchema = z.object({
  variantId: z.string().min(1).max(40),
  quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE),
});
export const cartSchema = z.array(cartItemSchema).max(MAX_CART_LINES);

export const checkoutSchema = z.object({
  fullName: required("Full name", 120),
  email: emailSchema,
  phone: phoneSchema,
  addressLine1: required("Street address", 200),
  addressLine2: trimmed(200).optional().default(""),
  suburb: required("Suburb", 100),
  city: required("City", 100),
  province: z.enum(PROVINCES as [string, ...string[]], { message: "Select a province" }),
  postalCode: postalCodeSchema,
  notes: trimmed(1000).optional().default(""),
  acceptTerms: z.literal("on", { message: "Please confirm you understand no payment is taken online" }),
  items: cartSchema.min(1, "Your cart is empty"),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const trackOrderSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^QOC-\d{6}-[0-9A-Z]{6}$/, "Enter a valid order reference, e.g. QOC-261124-7KQ4ZP"),
  email: emailSchema,
});

// ─── Admin ───
export const moneyInput = z
  .union([z.string(), z.number()])
  .transform((v, ctx) => {
    const cents = parseRandsToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Enter a valid amount in Rand" });
      return z.NEVER;
    }
    return cents;
  });

const optionalInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v === null || v === undefined ? null : Number(v)), z.number().int().min(min).max(max).nullable());

export const variantSchema = z.object({
  id: z.string().max(40).optional(),
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,40}$/, "SKU: 3–40 letters, numbers or dashes"),
  lengthInches: optionalInt(4, 60),
  colour: trimmed(60).optional().transform((v) => v || null),
  bundleSize: optionalInt(1, 10),
  label: trimmed(80).optional().transform((v) => v || null),
  price: moneyInput,
  compareAtPrice: z.union([z.literal(""), moneyInput]).optional().transform((v) => (v === "" || v === undefined ? null : v)),
  initialStock: optionalInt(0, 100000),
  lowStockThreshold: optionalInt(0, 1000),
  isActive: z.boolean().default(true),
});
export type VariantInput = z.infer<typeof variantSchema>;

export const productSchema = z.object({
  name: required("Product name", 150),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(80)
    .regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may contain lowercase letters, numbers and dashes")
    .optional(),
  shortDescription: trimmed(300).optional(),
  description: required("Description", 5000),
  categoryId: z.string().min(1, "Select a category").max(40),
  texture: z.enum(TEXTURES as [string, ...string[]], { message: "Select a texture" }),
  origin: trimmed(60).optional(),
  hairType: trimmed(100).optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
  isAvailable: z.boolean(),
  isFeatured: z.boolean(),
  isBestSeller: z.boolean(),
  seoTitle: trimmed(70).optional(),
  seoDescription: trimmed(170).optional(),
  variants: z.array(variantSchema).min(1, "Add at least one variant").max(40),
});
export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: required("Name", 80),
  slug: z.string().trim().toLowerCase().max(80).regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug").optional(),
  description: trimmed(500).optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean(),
});

export const stockAdjustSchema = z.object({
  variantId: z.string().min(1).max(40),
  type: z.enum(["RESTOCK", "MANUAL_INCREASE", "MANUAL_DECREASE", "DAMAGED", "SET"]),
  quantity: z.coerce.number().int().min(0).max(100000),
  note: trimmed(300).optional(),
});

export const settingsSchema = z.object({
  contactEmail: z.union([z.literal(""), emailSchema]).optional(),
  contactPhone: trimmed(30).optional(),
  whatsappNumber: trimmed(30).optional(),
  orderNotificationEmail: z.union([z.literal(""), emailSchema]).optional(),
  deliveryFee: moneyInput,
  freeDeliveryThreshold: z.union([z.literal(""), moneyInput]).optional(),
  defaultLowStockThreshold: z.coerce.number().int().min(0).max(1000),
  heroHeadline: required("Hero headline", 80),
  heroSubheadline: required("Hero sub-headline", 250),
  announcement: trimmed(140).optional(),
  instagramUrl: z.union([z.literal(""), z.url({ protocol: /^https$/ })]).optional(),
  tiktokUrl: z.union([z.literal(""), z.url({ protocol: /^https$/ })]).optional(),
  facebookUrl: z.union([z.literal(""), z.url({ protocol: /^https$/ })]).optional(),
  orderInstructions: trimmed(1000).optional(),
});

export const testimonialSchema = z.object({
  author: required("Name", 80),
  location: trimmed(80).optional(),
  quote: required("Quote", 600),
  rating: z.coerce.number().int().min(1).max(5),
});

/** Flatten zod errors to { field: message } for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
