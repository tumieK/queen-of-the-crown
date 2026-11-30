import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { logoutAction } from "@/app/auth-actions";
import { resendVerificationAction } from "./actions";
import { ChangePasswordForm } from "@/components/auth-forms";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { formatZAR } from "@/lib/money";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ welcome?: string; sent?: string }> }) {
  const user = await requireUser("/account");
  const { welcome, sent } = await searchParams;
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { reference: true, status: true, totalCents: true, createdAt: true, _count: { select: { items: true } } },
  });
  return (
    <div className="container-luxe py-12 sm:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">My account</p>
          <h1 className="text-5xl">{welcome ? "Welcome" : "Hello"}, {user.name.split(" ")[0]} 👑</h1>
        </div>
        <div className="flex gap-3">
          {(user.role === "ADMIN" || user.role === "STAFF") && <ButtonLink href="/admin" variant="gold" size="sm">Admin dashboard</ButtonLink>}
          <form action={logoutAction}><Button variant="outline" size="sm">Sign out</Button></form>
        </div>
      </div>
      {!user.emailVerified && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border border-gold/40 bg-champagne/20 p-4 text-sm">
          <p>{sent ? "Verification email sent — please check your inbox." : "Please verify your email address to secure your account."}</p>
          {!sent && <form action={resendVerificationAction}><button className="font-semibold underline underline-offset-4">Resend verification email</button></form>}
        </div>
      )}
      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_22rem]">
        <section aria-labelledby="orders-h">
          <h2 id="orders-h" className="mb-6 font-display text-3xl">Your orders</h2>
          {orders.length === 0 ? (
            <EmptyState title="No orders yet"><ButtonLink href="/shop">Start shopping</ButtonLink></EmptyState>
          ) : (
            <ul className="divide-y divide-sand border-y border-sand">
              {orders.map((o) => (
                <li key={o.reference}>
                  <Link href={`/account/orders/${o.reference}`} className="flex flex-wrap items-center justify-between gap-3 py-5 transition-colors hover:bg-cream/50 sm:px-3">
                    <div>
                      <p className="font-mono text-sm">{o.reference}</p>
                      <p className="text-xs text-muted">{formatDate(o.createdAt)} · {o._count.items} item{o._count.items === 1 ? "" : "s"}</p>
                    </div>
                    <span className="text-xs font-semibold uppercase tracking-[0.15em] text-gold-deep">{ORDER_STATUS_LABELS[o.status]}</span>
                    <span className="font-semibold tabular-nums">{formatZAR(o.totalCents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="space-y-8">
          <div className="bg-white p-6 shadow-sm">
            <h2 className="font-display text-2xl">Profile</h2>
            <p className="mt-3 text-sm">{user.name}<br /><span className="text-muted">{user.email}</span></p>
          </div>
          <div className="bg-white p-6 shadow-sm">
            <h2 className="mb-4 font-display text-2xl">Change password</h2>
            <ChangePasswordForm />
          </div>
        </aside>
      </div>
    </div>
  );
}
