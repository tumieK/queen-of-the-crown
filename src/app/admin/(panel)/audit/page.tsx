import { requireStaff } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { PageHeader } from "@/components/admin/admin-shell";
import { Pagination } from "@/components/admin/ui";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireStaff("audit:read");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50, include: { actor: { select: { name: true, email: true } } } }),
    prisma.auditLog.count(),
  ]);
  return (
    <>
      <PageHeader title="Audit log" description="A permanent record of sensitive administrative actions (sign-ins, price, stock, order and settings changes)." />
      <div className="overflow-x-auto rounded-xl border border-sand bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-sand bg-cream/40 text-left text-xs uppercase tracking-wider text-muted"><tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Who</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Details</th></tr></thead>
          <tbody className="divide-y divide-sand">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap px-4 py-2">{formatDate(l.createdAt, true)}</td>
                <td className="px-4 py-2">{l.actor?.name ?? "—"}</td>
                <td className="px-4 py-2 font-mono text-xs">{l.action}</td>
                <td className="px-4 py-2 text-xs">{l.entityType}{l.entityId ? ` · ${l.entityId.slice(0, 10)}…` : ""}</td>
                <td className="max-w-md truncate px-4 py-2 font-mono text-xs text-muted" title={l.metadata ? JSON.stringify(l.metadata) : ""}>{l.metadata ? JSON.stringify(l.metadata) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / 50))} href={(p) => `/admin/audit?page=${p}`} />
    </>
  );
}
