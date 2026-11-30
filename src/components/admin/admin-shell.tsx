"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CrownMark } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

export interface NavItem { href: string; label: string; badge?: number }

export function AdminShell({ nav, user, logout, children }: { nav: NavItem[]; user: { name: string; role: string }; logout: () => Promise<void>; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const sidebar = (
    <div className="flex h-full flex-col bg-onyx text-ivory/80">
      <Link href="/admin" className="flex items-center gap-3 border-b border-ivory/10 px-6 py-5">
        <CrownMark className="h-5 w-8" />
        <span className="font-display text-lg tracking-[0.18em] text-ivory">QOTC <span className="text-gold-light">Admin</span></span>
      </Link>
      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-0.5">
          {nav.map((n) => (
            <li key={n.href}>
              <Link href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={cn("relative flex items-center justify-between rounded-md px-3 py-2.5 text-sm transition-colors", isActive(n.href) ? "text-ivory" : "hover:bg-ivory/5 hover:text-ivory")}>
                {isActive(n.href) && <motion.span layoutId="admin-active" className="absolute inset-0 rounded-md bg-plum" transition={{ type: "spring", stiffness: 400, damping: 35 }} />}
                <span className="relative">{n.label}</span>
                {!!n.badge && <span className="relative rounded-full bg-gold px-2 py-0.5 text-[0.65rem] font-bold text-onyx">{n.badge}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-ivory/10 p-4 text-sm">
        <p className="truncate text-ivory">{user.name}</p>
        <p className="text-xs text-ivory/50">{user.role === "ADMIN" ? "Administrator" : "Staff"}</p>
        <div className="mt-3 flex gap-3 text-xs">
          <Link href="/" className="hover:text-gold-light" target="_blank">View store ↗</Link>
          <form action={logout}><button className="hover:text-gold-light">Sign out</button></form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f7f4f0] text-ink">
      <aside className="fixed inset-y-0 left-0 hidden w-60 lg:block">{sidebar}</aside>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <motion.div className="absolute inset-0 bg-onyx/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="absolute inset-y-0 left-0 w-64" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "tween", duration: 0.3 }}>{sidebar}</motion.aside>
          </div>
        )}
      </AnimatePresence>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-sand bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open admin menu" className="rounded-md border border-sand px-3 py-1.5 text-sm">Menu</button>
          <span className="font-display text-lg">QOTC Admin</span>
        </header>
        <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
