import { getCurrentUser } from "@/server/auth/session";
import { can } from "@/server/auth/rbac";
import { prisma } from "@/server/db";
import { audit } from "@/server/services/audit";

/** CSV export of active subscribers — admin only, audited. */
export async function GET() {
  const user = await getCurrentUser();
  if (!can(user, "content:write")) return new Response("Forbidden", { status: 403 });
  const subs = await prisma.newsletterSubscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "asc" }, select: { email: true, createdAt: true } });
  await audit(prisma, { actorId: user!.id, action: "newsletter.export", entityType: "NewsletterSubscriber", metadata: { count: subs.length } });
  // Neutralise spreadsheet formula injection (=, +, -, @).
  const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const csv = ["email,subscribed_at", ...subs.map((s) => `${cell(s.email)},${s.createdAt.toISOString()}`)].join("\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="newsletter-subscribers.csv"', "Cache-Control": "no-store" } });
}
