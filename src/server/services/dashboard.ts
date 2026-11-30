import "server-only";
import { prisma } from "../db";
import { assertCan, type Actor } from "../auth/rbac";
import { lowStockVariants } from "./inventory";
import { IN_PROGRESS_STATUSES } from "@/lib/order-status";

export async function getDashboard(actor: Actor) {
  assertCan(actor, "dashboard:view");
  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const since14 = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);
  since14.setHours(0, 0, 0, 0);

  const [totalProducts, activeProducts, statusCounts, stock, lowStock, recentOrders, valueAll, value30, deliveredValue, paid, daily, subscribers] = await Promise.all([
    prisma.product.count({ where: { status: { not: "ARCHIVED" } } }),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.productVariant.aggregate({ where: { isActive: true, product: { status: { not: "ARCHIVED" } } }, _sum: { stockOnHand: true, reserved: true } }),
    lowStockVariants(10),
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, reference: true, customerName: true, status: true, totalCents: true, createdAt: true } }),
    prisma.order.aggregate({ where: { status: { not: "CANCELLED" } }, _sum: { totalCents: true } }),
    prisma.order.aggregate({ where: { status: { not: "CANCELLED" }, createdAt: { gte: since30 } }, _sum: { totalCents: true }, _count: { _all: true } }),
    prisma.order.aggregate({ where: { status: "DELIVERED" }, _sum: { totalCents: true } }),
    prisma.paymentTransaction.aggregate({ where: { status: "SUCCEEDED" }, _sum: { amountCents: true } }),
    prisma.$queryRaw<Array<{ day: Date; orders: bigint; value: bigint }>>`
      SELECT date_trunc('day', "createdAt" AT TIME ZONE 'Africa/Johannesburg') AS day, count(*) AS orders, coalesce(sum("totalCents"), 0) AS value
      FROM "Order" WHERE "createdAt" >= ${since14} AND "status" <> 'CANCELLED'
      GROUP BY 1 ORDER BY 1`,
    prisma.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
  ]);

  const byStatus = Object.fromEntries(statusCounts.map((s) => [s.status, s._count._all])) as Record<string, number>;
  const totalOrders = statusCounts.reduce((s, x) => s + x._count._all, 0);
  const inProgress = IN_PROGRESS_STATUSES.reduce((s, st) => s + (byStatus[st] ?? 0), 0);

  // Fill missing days so the chart has 14 evenly-spaced bars.
  const series: { date: string; orders: number; valueCents: number }[] = [];
  const map = new Map(daily.map((d) => [new Date(d.day).toISOString().slice(0, 10), d]));
  for (let i = 13; i >= 0; i--) {
    const day = new Date(Date.now() + 2 * 3600_000 - i * 86400_000).toISOString().slice(0, 10);
    const row = map.get(day);
    series.push({ date: day, orders: row ? Number(row.orders) : 0, valueCents: row ? Number(row.value) : 0 });
  }

  return {
    totalProducts,
    activeProducts,
    totalOrders,
    pending: byStatus.PENDING_CONFIRMATION ?? 0,
    inProgress,
    delivered: byStatus.DELIVERED ?? 0,
    cancelled: byStatus.CANCELLED ?? 0,
    byStatus,
    stockOnHand: stock._sum.stockOnHand ?? 0,
    stockReserved: stock._sum.reserved ?? 0,
    lowStock,
    recentOrders,
    orderValueAllCents: valueAll._sum.totalCents ?? 0,
    orderValue30Cents: value30._sum.totalCents ?? 0,
    orders30: value30._count._all,
    deliveredValueCents: deliveredValue._sum.totalCents ?? 0,
    revenueReceivedCents: paid._sum.amountCents ?? 0,
    series,
    subscribers,
  };
}
