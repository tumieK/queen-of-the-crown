import { beforeEach, describe, expect, it } from "vitest";
import { prisma, resetDb, createUser, createProductWithStock, checkoutInput } from "../helpers/db";
import { AuthorizationError, can, type Actor } from "@/server/auth/rbac";
import { createProduct, updateProduct, deleteProduct, setProductStatus, listProductsAdmin } from "@/server/services/products";
import { saveCategory, deleteCategory } from "@/server/services/categories";
import { adjustStock } from "@/server/services/inventory";
import { placeOrder, updateOrderStatus, listOrders, getOrderForAdmin, addOrderNote } from "@/server/services/orders";
import { listCustomers, setCustomerDisabled } from "@/server/services/customers";
import { updateSettings } from "@/server/services/settings";
import { getDashboard } from "@/server/services/dashboard";

beforeEach(resetDb);

const productInput = (categoryId: string) => ({
  name: "Silk Press Bundle", description: "Lovely", categoryId, texture: "STRAIGHT", status: "ACTIVE", isAvailable: true, isFeatured: false, isBestSeller: false,
  variants: [{ sku: "SPB-16", lengthInches: "16", price: "1499.00", initialStock: "4", isActive: true }],
});

describe("role-based access control (server-side, every admin action)", () => {
  it("customers and anonymous users are denied every administrative operation", async () => {
    const customer = await createUser("CUSTOMER");
    const { product, variant, category } = await createProductWithStock(5);
    const order = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null);
    for (const actor of [customer, null] as (Actor | null)[]) {
      const attempts = [
        () => createProduct(actor as Actor, productInput(category.id)),
        () => updateProduct(actor as Actor, product.id, productInput(category.id)),
        () => deleteProduct(actor as Actor, product.id),
        () => setProductStatus(actor as Actor, product.id, "ARCHIVED"),
        () => listProductsAdmin(actor as Actor, {}),
        () => saveCategory(actor as Actor, null, { name: "Hack", isActive: true }),
        () => deleteCategory(actor as Actor, category.id),
        () => adjustStock(actor as Actor, { variantId: variant.id, type: "RESTOCK", quantity: 100 }),
        () => updateOrderStatus(actor as Actor, { orderId: order.id, status: "CANCELLED" }),
        () => listOrders(actor as Actor, {}),
        () => getOrderForAdmin(actor as Actor, order.id),
        () => addOrderNote(actor as Actor, order.id, "x"),
        () => listCustomers(actor as Actor, {}),
        () => setCustomerDisabled(actor as Actor, customer.id, true),
        () => updateSettings(actor as Actor, {} as never),
        () => getDashboard(actor as Actor),
      ];
      for (const attempt of attempts) await expect(attempt()).rejects.toBeInstanceOf(AuthorizationError);
    }
    // Nothing changed
    expect(await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).toMatchObject({ stockOnHand: 5, reserved: 1 });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING_CONFIRMATION");
    expect(await prisma.product.count()).toBe(1);
  });

  it("STAFF can process orders and stock but cannot change prices, settings or customers", async () => {
    const staff = await createUser("STAFF");
    const { product, variant, category } = await createProductWithStock(5);
    const order = await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null);
    await expect(updateOrderStatus(staff, { orderId: order.id, status: "CONFIRMED" })).resolves.toBeTruthy();
    await expect(adjustStock(staff, { variantId: variant.id, type: "RESTOCK", quantity: 3 })).resolves.toBeTruthy();
    await expect(createProduct(staff, productInput(category.id))).rejects.toBeInstanceOf(AuthorizationError);
    await expect(updateProduct(staff, product.id, productInput(category.id))).rejects.toBeInstanceOf(AuthorizationError);
    await expect(updateSettings(staff, {} as never)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(setCustomerDisabled(staff, staff.id, true)).rejects.toBeInstanceOf(AuthorizationError);
    expect(can(staff, "prices:write")).toBe(false);
  });

  it("ADMIN can manage everything and every change is audit-logged", async () => {
    const admin = await createUser("ADMIN");
    const cat = await saveCategory(admin, null, { name: "Wigs", isActive: true });
    const p = await createProduct(admin, productInput(cat.id));
    await updateProduct(admin, p.id, { ...productInput(cat.id), variants: [{ id: (await prisma.productVariant.findFirstOrThrow({ where: { productId: p.id } })).id, sku: "SPB-16", price: "1599.00", isActive: true }] });
    const actions = (await prisma.auditLog.findMany({ where: { actorId: admin.id } })).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["category.create", "product.create", "product.update"]));
    const upd = await prisma.auditLog.findFirstOrThrow({ where: { action: "product.update" } });
    expect(upd.metadata).toMatchObject({ priceChanges: { "SPB-16": { from: 149900, to: 159900 } } });
  });

  it("products with order history cannot be deleted, only archived", async () => {
    const admin = await createUser("ADMIN");
    const { product, variant } = await createProductWithStock(5);
    await placeOrder(checkoutInput([{ variantId: variant.id, quantity: 1 }]), null);
    await expect(deleteProduct(admin, product.id)).rejects.toThrow(/Archive it instead/);
    await setProductStatus(admin, product.id, "ARCHIVED");
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).archivedAt).not.toBeNull();
  });

  it("categories with products cannot be deleted", async () => {
    const admin = await createUser("ADMIN");
    const { category } = await createProductWithStock(1);
    await expect(deleteCategory(admin, category.id)).rejects.toThrow(/still contains/);
  });
});
