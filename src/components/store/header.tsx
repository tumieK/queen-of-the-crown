"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";
import { useCart, cart } from "@/components/cart/cart-store";
import { BagIcon, CloseIcon, MenuIcon, SearchIcon, UserIcon, ArrowRight } from "./icons";

interface NavCategory { name: string; slug: string }

export function Header({ categories, announcement, signedIn }: { categories: NavCategory[]; announcement?: string | null; signedIn: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const { count, bump, ready } = useCart();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  const nav = [
    { href: "/shop", label: "Shop All" },
    { href: "/shop?category=wigs", label: "Wigs" },
    { href: "/shop?category=hair-bundles", label: "Bundles" },
    { href: "/shop?category=closures-frontals", label: "Closures & Frontals" },
    { href: "/about", label: "Our Story" },
  ];

  return (
    <>
      {announcement && (
        <div className="relative z-50 overflow-hidden bg-onyx py-2 text-center text-[0.68rem] font-medium uppercase tracking-[0.28em] text-champagne">
          <div className="flex w-max animate-marquee gap-16 whitespace-nowrap motion-reduce:animate-none motion-reduce:w-full motion-reduce:justify-center">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} aria-hidden={i > 0} className={cn(i > 0 && "motion-reduce:hidden")}>
                ✦ {announcement}
              </span>
            ))}
          </div>
        </div>
      )}
      <header
        className={cn(
          "sticky top-0 z-40 transition-all duration-500 ease-[var(--ease-luxe)]",
          scrolled ? "bg-ivory/90 shadow-[0_8px_30px_-18px_rgba(18,13,16,0.35)] backdrop-blur-md" : "bg-ivory",
        )}
      >
        <div className={cn("container-luxe grid grid-cols-[1fr_auto_1fr] items-center transition-all duration-500", scrolled ? "py-3" : "py-5")}>
          <div className="flex items-center gap-1">
            <button className="-ml-2 p-2 lg:hidden" aria-label="Open menu" aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen(true)}>
              <MenuIcon className="h-6 w-6" />
            </button>
            <nav aria-label="Main" className="hidden lg:block">
              <ul className="flex items-center gap-7">
                {nav.slice(0, 3).map((n) => (
                  <li key={n.href}>
                    <NavLink href={n.href} active={pathname === n.href}>{n.label}</NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <Logo />
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <nav aria-label="Secondary" className="mr-4 hidden xl:block">
              <ul className="flex items-center gap-7">
                {nav.slice(3).map((n) => (
                  <li key={n.href}>
                    <NavLink href={n.href} active={pathname === n.href}>{n.label}</NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <button className="p-2 transition-colors hover:text-gold-deep" aria-label="Search products" onClick={() => setSearchOpen(true)}>
              <SearchIcon className="h-5 w-5" />
            </button>
            <Link href={signedIn ? "/account" : "/login"} className="hidden p-2 transition-colors hover:text-gold-deep sm:block" aria-label={signedIn ? "My account" : "Sign in"}>
              <UserIcon className="h-5 w-5" />
            </Link>
            <button className="relative -mr-2 p-2 transition-colors hover:text-gold-deep" aria-label={`Shopping bag, ${count} item${count === 1 ? "" : "s"}`} onClick={() => cart.openDrawer(true)}>
              <BagIcon className="h-5 w-5" />
              <AnimatePresence>
                {ready && count > 0 && (
                  <motion.span
                    key={bump}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: [1.5, 1], opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 18 }}
                    className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gradient-to-br from-gold to-gold-deep px-1 text-[0.62rem] font-bold text-onyx"
                    aria-hidden="true"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>
        <div className="divider-gold opacity-60" />
      </header>

      <AnimatePresence>{menuOpen && <MobileMenu nav={nav} categories={categories} signedIn={signedIn} onClose={() => setMenuOpen(false)} />}</AnimatePresence>
      <AnimatePresence>{searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}</AnimatePresence>
    </>
  );
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("group relative py-1 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-ink transition-colors hover:text-gold-deep", active && "text-gold-deep")}>
      {children}
      <span className={cn("absolute -bottom-0.5 left-0 h-px w-full origin-left bg-gold-deep transition-transform duration-500 ease-[var(--ease-luxe)]", active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100")} />
    </Link>
  );
}

function MobileMenu({ nav, categories, signedIn, onClose }: { nav: { href: string; label: string }[]; categories: NavCategory[]; signedIn: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu" id="mobile-menu">
      <motion.div className="absolute inset-0 bg-onyx/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div
        className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-onyx text-ivory"
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        exit={{ x: "-100%" }}
        transition={{ type: "tween", duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-center justify-between border-b border-ivory/10 px-6 py-5">
          <Logo light />
          <button ref={closeRef} className="p-2" aria-label="Close menu" onClick={onClose}>
            <CloseIcon className="h-6 w-6" />
          </button>
        </div>
        <motion.ul className="space-y-1 px-6 py-6" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.15 } } }}>
          {nav.map((n) => (
            <motion.li key={n.href} variants={{ hidden: { opacity: 0, x: -20 }, show: { opacity: 1, x: 0 } }}>
              <Link href={n.href} className="flex items-center justify-between py-3 font-display text-2xl" onClick={onClose}>
                {n.label} <ArrowRight className="h-4 w-4 text-gold" />
              </Link>
            </motion.li>
          ))}
        </motion.ul>
        <div className="px-6">
          <p className="eyebrow mb-3 text-gold-light">Shop by texture</p>
          <ul className="grid grid-cols-2 gap-2 text-sm">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/shop?category=${c.slug}`} onClick={onClose} className="block border border-ivory/10 px-3 py-2.5 transition-colors hover:border-gold hover:text-gold-light">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-auto space-y-3 border-t border-ivory/10 px-6 py-6 text-sm">
          <Link href={signedIn ? "/account" : "/login"} onClick={onClose} className="flex items-center gap-3"><UserIcon className="h-5 w-5 text-gold" />{signedIn ? "My account" : "Sign in / Register"}</Link>
          <Link href="/track" onClick={onClose} className="flex items-center gap-3"><SearchIcon className="h-5 w-5 text-gold" />Track an order</Link>
        </div>
      </motion.div>
    </div>
  );
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Search">
      <motion.div className="absolute inset-0 bg-onyx/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div className="relative bg-ivory py-10 shadow-2xl" initial={{ y: "-100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <form
          className="container-luxe flex items-center gap-4"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = inputRef.current?.value.trim();
            router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
            onClose();
          }}
        >
          <SearchIcon className="h-6 w-6 shrink-0 text-gold-deep" />
          <label htmlFor="site-search" className="sr-only">Search products</label>
          <input ref={inputRef} id="site-search" name="q" type="search" maxLength={80} placeholder="Search wigs, bundles, textures…" className="w-full border-0 bg-transparent font-display text-2xl placeholder:text-muted/50 focus:outline-none sm:text-4xl" />
          <button type="button" onClick={onClose} className="p-2" aria-label="Close search"><CloseIcon className="h-6 w-6" /></button>
        </form>
      </motion.div>
    </div>
  );
}
