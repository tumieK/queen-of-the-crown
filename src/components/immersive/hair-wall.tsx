"use client";
import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform, useReducedMotion } from "motion/react";
import type { ProductCardData } from "@/server/services/catalog";
import { formatZAR } from "@/lib/money";
import { TEXTURE_LABELS } from "@/lib/constants";

/**
 * "The hair wall": a pinned section that scrolls sideways, like walking along the
 * boutique's display wall. Each piece sits on a lit shelf with a hanging price tag.
 * On touch screens it becomes a native swipeable shelf.
 */
export function HairWall({ products }: { products: ProductCardData[] }) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [distance, setDistance] = useState(0);
  const [pin, setPin] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const desktop = window.matchMedia("(min-width: 1024px)").matches && !reduce;
      setPin(desktop);
      setDistance(desktop && track.current ? Math.max(0, track.current.scrollWidth - window.innerWidth) : 0);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [reduce, products.length]);

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <section ref={section} className="relative bg-gradient-to-b from-plum-deep to-onyx text-ivory" style={{ height: pin ? `calc(100vh + ${distance}px)` : undefined }} aria-label="The hair wall">
      <div className={pin ? "sticky top-0 flex h-screen flex-col justify-center overflow-hidden" : "py-20"}>
        <div className="container-luxe mb-10 flex items-end justify-between">
          <div>
            <p className="eyebrow text-gold-light">The hair wall</p>
            <h2 className="mt-2 text-5xl sm:text-6xl">Browse the shelves</h2>
          </div>
          <Link href="/shop" className="hidden text-xs uppercase tracking-[0.25em] text-gold-light hover:text-ivory sm:block">See everything →</Link>
        </div>
        <motion.div ref={track} style={pin ? { x } : undefined} className={pin ? "flex w-max gap-10 pl-[6vw] pr-[10vw]" : "flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-6"}>
          {products.map((p, i) => {
            const v = p.variants.reduce((m, x) => (x.priceCents < m.priceCents ? x : m), p.variants[0]);
            return (
              <Link key={p.id} href={`/products/${p.slug}`} data-cursor="View" className="group relative w-[72vw] shrink-0 snap-center sm:w-[42vw] lg:w-[24vw]">
                {/* spotlight */}
                <div className="pointer-events-none absolute -top-10 left-1/2 h-40 w-3/4 -translate-x-1/2 rounded-full bg-gold-light/20 blur-3xl transition-opacity duration-700 group-hover:opacity-100 lg:opacity-60" />
                <div className="relative aspect-[4/5] overflow-hidden rounded-t-[40%] bg-plum shadow-[0_40px_60px_-30px_rgba(0,0,0,0.9)]">
                  {p.images[0] && <Image src={p.images[0].url} alt={p.images[0].alt} fill sizes="(min-width:1024px) 24vw, 70vw" className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-luxe)] group-hover:scale-110" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-onyx/50 to-transparent" />
                </div>
                {/* shelf */}
                <div className="h-3 bg-gradient-to-b from-gold-light via-gold to-gold-deep shadow-[0_14px_20px_-8px_rgba(0,0,0,0.8)]" />
                {/* hanging price tag */}
                <div className="absolute right-6 top-[68%] origin-top transition-transform duration-500 group-hover:rotate-[-8deg]">
                  <div className="mx-auto h-6 w-px bg-gold-light/70" />
                  <div className="rounded-sm bg-ivory px-3 py-2 text-center text-onyx shadow-lg">
                    <p className="text-[0.55rem] uppercase tracking-[0.2em] text-muted">from</p>
                    <p className="font-display text-lg leading-none tabular-nums">{v ? formatZAR(v.priceCents, { showCents: false }) : ""}</p>
                  </div>
                </div>
                <div className="mt-5">
                  <p className="text-[0.62rem] uppercase tracking-[0.25em] text-gold-light">{String(i + 1).padStart(2, "0")} · {TEXTURE_LABELS[p.texture]}</p>
                  <h3 className="mt-1 font-display text-2xl">{p.name}</h3>
                </div>
              </Link>
            );
          })}
        </motion.div>
        {pin && (
          <div className="container-luxe mt-10">
            <div className="h-px w-full bg-ivory/15"><motion.div className="h-px bg-gold" style={{ width: bar }} /></div>
          </div>
        )}
      </div>
    </section>
  );
}
