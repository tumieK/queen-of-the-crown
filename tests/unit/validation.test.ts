import { describe, expect, it } from "vitest";
import { checkoutSchema, passwordSchema, phoneSchema, registerSchema, trackOrderSchema, productSchema, cartSchema } from "@/lib/validation";
import { slugify, variantLabel, maskEmail } from "@/lib/utils";

const validCheckout = {
  fullName: "Thandi P", email: "THANDI@Example.com ", phone: "+27 82 123 4567", addressLine1: "1 Main", suburb: "Hatfield", city: "Pretoria",
  province: "GAUTENG", postalCode: "0083", acceptTerms: "on", items: [{ variantId: "abc", quantity: 2 }],
};

describe("input validation", () => {
  it("accepts a valid checkout and normalises email/phone", () => {
    const r = checkoutSchema.parse(validCheckout);
    expect(r.email).toBe("thandi@example.com");
    expect(r.phone).toBe("+27821234567");
  });
  it("requires acknowledgement that no payment is taken", () => {
    expect(checkoutSchema.safeParse({ ...validCheckout, acceptTerms: undefined }).success).toBe(false);
  });
  it("rejects bad SA phone numbers, postal codes, provinces and empty carts", () => {
    expect(phoneSchema.safeParse("12345").success).toBe(false);
    expect(phoneSchema.safeParse("0821234567").success).toBe(true);
    expect(checkoutSchema.safeParse({ ...validCheckout, postalCode: "12345" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...validCheckout, province: "LONDON" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...validCheckout, items: [] }).success).toBe(false);
  });
  it("caps quantities and cart size", () => {
    expect(cartSchema.safeParse([{ variantId: "a", quantity: 0 }]).success).toBe(false);
    expect(cartSchema.safeParse([{ variantId: "a", quantity: 21 }]).success).toBe(false);
    expect(cartSchema.safeParse([{ variantId: "a", quantity: 1.5 }]).success).toBe(false);
    expect(cartSchema.safeParse(Array.from({ length: 31 }, (_, i) => ({ variantId: `v${i}`, quantity: 1 }))).success).toBe(false);
  });
  it("enforces the password policy", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletterslong").success).toBe(false);
    expect(passwordSchema.safeParse("password123").success).toBe(false);
    expect(passwordSchema.safeParse("Crown-and-glory-7").success).toBe(true);
  });
  it("rejects passwords containing the email name and mismatched confirmation", () => {
    const base = { name: "Zinhle", email: "zinhle@example.com", password: "zinhle-2026-secure", confirmPassword: "zinhle-2026-secure" };
    expect(registerSchema.safeParse(base).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "Velvet-crown-77", confirmPassword: "different-777x" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "Velvet-crown-77", confirmPassword: "Velvet-crown-77" }).success).toBe(true);
  });
  it("validates order references", () => {
    expect(trackOrderSchema.safeParse({ reference: "qoc-261124-7kq4zp", email: "a@b.co" }).success).toBe(true);
    expect(trackOrderSchema.safeParse({ reference: "1; DROP TABLE", email: "a@b.co" }).success).toBe(false);
  });
  it("parses product prices to integer cents", () => {
    const r = productSchema.parse({
      name: "X", description: "Y", categoryId: "c", texture: "STRAIGHT", status: "ACTIVE", isAvailable: true, isFeatured: false, isBestSeller: false,
      variants: [{ sku: "qoc-x-1", price: "1 299.99", compareAtPrice: "", lengthInches: "18", initialStock: "5", lowStockThreshold: "", isActive: true }],
    });
    expect(r.variants[0].price).toBe(129999);
    expect(r.variants[0].sku).toBe("QOC-X-1");
    expect(r.variants[0].lengthInches).toBe(18);
    expect(r.variants[0].compareAtPrice).toBeNull();
  });
  it("rejects invalid prices and SKUs", () => {
    const base = { name: "X", description: "Y", categoryId: "c", texture: "STRAIGHT", status: "ACTIVE", isAvailable: true, isFeatured: false, isBestSeller: false };
    expect(productSchema.safeParse({ ...base, variants: [{ sku: "OK-1", price: "-10", isActive: true }] }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, variants: [{ sku: "<script>", price: "10", isActive: true }] }).success).toBe(false);
  });
});

describe("utils", () => {
  it("slugifies safely", () => {
    expect(slugify("Queen's 4-Bundle Deal — Straight!")).toBe("queens-4-bundle-deal-straight");
    expect(slugify("<script>alert(1)</script>")).toBe("script-alert-1-script");
  });
  it("builds variant labels", () => {
    expect(variantLabel({ lengthInches: 18, colour: "1B", bundleSize: 3 })).toBe('18" · 1B · 3 bundles');
    expect(variantLabel({})).toBe("Standard");
  });
  it("masks emails", () => expect(maskEmail("thandi@example.com")).toBe("th***@example.com"));
});
