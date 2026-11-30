import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { assertCan, type Actor } from "../auth/rbac";
import { deleteAllSessionsForUser } from "../auth/session-store";
import { audit } from "./audit";
import { UserFacingError } from "./errors";

export async function listCustomers(actor: Actor, opts: { q?: string; page?: number }) {
  assertCan(actor, "customers:read");
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.UserWhereInput = {
    role: "CUSTOMER",
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
  };
  const [customers, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * 20,
      take: 20,
      select: { id: true, name: true, email: true, phone: true, createdAt: true, disabledAt: true, emailVerifiedAt: true, lastLoginAt: true, _count: { select: { orders: true } } },
    }),
    prisma.user.count({ where }),
  ]);
  return { customers, total, page, pageCount: Math.max(1, Math.ceil(total / 20)) };
}

export async function getCustomer(actor: Actor, id: string) {
  assertCan(actor, "customers:read");
  const customer = await prisma.user.findFirst({
    where: { id, role: "CUSTOMER" },
    select: {
      id: true, name: true, email: true, phone: true, createdAt: true, disabledAt: true, emailVerifiedAt: true, lastLoginAt: true,
      orders: { orderBy: { createdAt: "desc" }, select: { id: true, reference: true, status: true, totalCents: true, createdAt: true } },
      addresses: true,
    },
  });
  return customer;
}

export async function setCustomerDisabled(actor: Actor, id: string, disabled: boolean) {
  assertCan(actor, "customers:write");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || user.role !== "CUSTOMER") throw new UserFacingError("Customer not found");
  await prisma.user.update({ where: { id }, data: { disabledAt: disabled ? new Date() : null } });
  if (disabled) await deleteAllSessionsForUser(id);
  await audit(prisma, { actorId: actor.id, action: disabled ? "customer.disable" : "customer.enable", entityType: "User", entityId: id });
}

/** Orders placed by guests (no account) – grouped by email for the admin. */
export async function listGuestCustomers(actor: Actor, take = 50) {
  assertCan(actor, "customers:read");
  return prisma.order.groupBy({
    by: ["customerEmail", "customerName"],
    where: { userId: null },
    _count: { _all: true },
    _sum: { totalCents: true },
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
    take,
  });
}
