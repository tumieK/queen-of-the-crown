import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/rbac";
import { prisma } from "@/server/db";
import { AdminShell, type NavItem } from "@/components/admin/admin-shell";
import { adminLogoutAction } from "./actions";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin | Queen of the Crown" }, robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff("dashboard:view"); // server-side gate for every admin page
  const pending = await prisma.order.count({ where: { status: "PENDING_CONFIRMATION" } });
  const nav: NavItem[] = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/orders", label: "Orders", badge: pending },
    { href: "/admin/products", label: "Products" },
    { href: "/admin/inventory", label: "Inventory" },
    ...(can(user, "categories:write") ? [{ href: "/admin/categories", label: "Categories" }] : []),
    { href: "/admin/customers", label: "Customers" },
    ...(can(user, "content:write") ? [{ href: "/admin/content", label: "Testimonials & newsletter" }] : []),
    ...(can(user, "settings:write") ? [{ href: "/admin/settings", label: "Store settings" }] : []),
    ...(can(user, "audit:read") ? [{ href: "/admin/audit", label: "Audit log" }] : []),
  ];
  return (
    <AdminShell nav={nav} user={{ name: user.name, role: user.role }} logout={adminLogoutAction}>
      {children}
    </AdminShell>
  );
}
