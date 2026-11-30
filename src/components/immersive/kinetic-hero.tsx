"use client";
import Image from "next/image";
import { useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion } from "motion/react";
import { ButtonLink } from "@/components/ui/button";
import { Magnetic } from "./magnetic";

/**
 * Full-bleed photographic hero. The photo slowly settles (Ken Burns) and zooms as you
 * scroll; the giant brand words slide in opposite directions with scroll (kinetic type).
 */
export function KineticHero({ image, headline, subheadline }: { image: { url: string; alt: string } | null; headline: string; subheadline: string }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const r = (a: number) => (reduce ? 0 : a);
  const left = useTransform(scrollYProgress, [0, 1], ["0%", `${r(-28)}%`]);
  const right = useTransform(scrollYProgress, [0, 1], ["0%", `${r(22)}%`]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1 + r(0.25)]);
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const line = { hidden: { y: "105%" }, show: (i: number) => ({ y: 0, transition: { duration: 1.3, delay: 0.25 + i * 0.12, ease: [0.22, 1, 0.36, 1] as const } }) };

  return (
    <section ref={ref} className="relative h-[calc(100svh-6.5rem)] min-h-[600px] overflow-hidden bg-onyx text-ivory" aria-label="Welcome">
      <motion.div className="absolute inset-0" style={{ scale }}>
        <motion.div className="absolute inset-0" initial={{ scale: reduce ? 1 : 1.18, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 2.6, ease: [0.22, 1, 0.36, 1] }}>
          {image && <Image src={image.url} alt={image.alt} fill priority sizes="100vw" className="object-cover" />}
        </motion.div>
      </motion.div>
      {/* warm boutique lighting */}
      <div className="absolute inset-0 bg-gradient-to-b from-onyx/70 via-onyx/25 to-onyx/90" aria-hidden="true" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(232,207,159,0.28),transparent_55%)] mix-blend-soft-light" aria-hidden="true" />

      <div className="relative flex h-full flex-col justify-end pb-16 sm:pb-20">
        <h1 className="sr-only">Queen of the Crown — {headline}</h1>
        <div aria-hidden="true" className="select-none font-display leading-[0.82] tracking-tight">
          <div className="overflow-hidden">
            <motion.p style={{ x: left }} className="pl-[4vw] text-[22vw] font-medium sm:text-[17vw]" variants={line} custom={0} initial="hidden" animate="show">QUEEN</motion.p>
          </div>
          <div className="overflow-hidden">
            <motion.p style={{ x: right }} className="text-right pr-[4vw] text-[22vw] font-medium sm:text-[14vw]" variants={line} custom={1} initial="hidden" animate="show">
              <span className="text-gold-gradient shimmer-gold block whitespace-nowrap pr-[2vw] text-[11vw] italic leading-none sm:mr-[2vw] sm:inline sm:pr-0 sm:align-middle sm:text-[7vw]">of the</span>CROWN
            </motion.p>
          </div>
        </div>
        <motion.div style={{ opacity: fade }} className="container-luxe mt-6 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <motion.p className="max-w-md text-base leading-relaxed text-ivory/80 sm:text-lg" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1, duration: 1 }}>
            <span className="mb-2 block font-display text-2xl italic text-gold-light">{headline}.</span>
            {subheadline}
          </motion.p>
          <motion.div className="flex flex-wrap gap-3 [&_a]:whitespace-nowrap" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 1 }}>
            <Magnetic><ButtonLink href="/shop" variant="gold" size="lg">Shop the collection</ButtonLink></Magnetic>
            <Magnetic><ButtonLink href="#boutique" variant="light" size="lg">Step inside</ButtonLink></Magnetic>
          </motion.div>
        </motion.div>
      </div>
      <div className="absolute inset-x-0 bottom-0 border-t border-ivory/15 bg-onyx/30 backdrop-blur-sm">
        <div className="container-luxe flex items-center justify-between py-3 text-[0.62rem] uppercase tracking-[0.28em] text-ivory/70">
          <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" /> Boutique open · South Africa</span>
          <span className="hidden sm:inline">100% virgin human hair</span>
          <span className="flex items-center gap-2">Scroll <span className="relative block h-4 w-px overflow-hidden bg-ivory/30"><span className="absolute inset-x-0 top-0 h-1/2 animate-[float_1.6s_ease-in-out_infinite] bg-gold" /></span></span>
        </div>
      </div>
    </section>
  );
}
