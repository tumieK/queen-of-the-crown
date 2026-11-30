"use client";
import Image from "next/image";
import { motion, useScroll, useTransform, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { ButtonLink } from "@/components/ui/button";
import { CrownMark } from "@/components/ui/logo";

// Flowing "hair strand" curves drawn in gold behind the hero copy.
const STRANDS = [
  "M-50 520 C 200 380, 380 640, 620 460 S 1000 300, 1300 470",
  "M-50 560 C 220 430, 400 690, 640 510 S 1020 350, 1300 520",
  "M-50 600 C 240 480, 420 740, 660 560 S 1040 400, 1300 570",
  "M-50 470 C 180 330, 360 590, 600 410 S 980 250, 1300 420",
  "M-50 650 C 260 530, 440 790, 680 610 S 1060 450, 1300 620",
];

export function Hero({ headline, subheadline, image }: { headline: string; subheadline: string; image: { url: string; alt: string } | null }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 90]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -40]);
  const words = headline.split(" ");

  return (
    <section ref={ref} className="relative isolate overflow-hidden bg-gradient-to-br from-onyx via-plum-deep to-plum text-ivory">
      {/* ambient glows */}
      <div className="pointer-events-none absolute -left-40 top-10 h-[28rem] w-[28rem] rounded-full bg-rose/25 blur-[120px] animate-float" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-[32rem] w-[32rem] rounded-full bg-gold/20 blur-[130px] animate-float [animation-delay:-3s]" aria-hidden="true" />
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-60" viewBox="0 0 1250 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="hero-gold" x1="0" x2="1">
            <stop offset="0" stopColor="#8a6a35" stopOpacity="0" />
            <stop offset="0.35" stopColor="#e8cf9f" />
            <stop offset="0.7" stopColor="#c6a26b" />
            <stop offset="1" stopColor="#8a6a35" stopOpacity="0" />
          </linearGradient>
        </defs>
        {STRANDS.map((d, i) => (
          <motion.path
            key={i}
            d={d}
            fill="none"
            stroke="url(#hero-gold)"
            strokeWidth={i === 2 ? 1.6 : 0.9}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 2.6, delay: 0.3 + i * 0.18, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </svg>

      <div className="container-luxe relative grid min-h-[calc(100svh-7rem)] items-center gap-10 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
        <motion.div style={{ y: copyY }} className="relative z-10 max-w-xl">
          <motion.p className="eyebrow mb-6 flex items-center gap-3 text-gold-light" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <CrownMark className="h-4 w-6" /> Luxury Virgin Hair · South Africa
          </motion.p>
          <h1 className="font-display text-[3.4rem] font-medium leading-[0.95] sm:text-7xl lg:text-[5.6rem]">
            {words.map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-2 align-bottom">
                <motion.span
                  className={`inline-block ${i === words.length - 1 ? "text-gold-gradient shimmer-gold italic" : ""}`}
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                >
                  {w}
                </motion.span>
                {i < words.length - 1 && " "}
              </span>
            ))}
          </h1>
          <motion.p className="mt-6 max-w-md text-base leading-relaxed text-ivory/75 sm:text-lg" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.7 }}>
            {subheadline}
          </motion.p>
          <motion.div className="mt-10 flex flex-col gap-3 sm:flex-row" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.9 }}>
            <ButtonLink href="/shop" variant="gold" size="lg">Shop the collection</ButtonLink>
            <ButtonLink href="/shop?category=wigs" variant="light" size="lg">Explore wigs</ButtonLink>
          </motion.div>
          <motion.dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-ivory/15 pt-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 1 }}>
            {[["100%", "Virgin human hair"], ["12+", "Months of wear"], ["9", "Provinces delivered"]].map(([n, l]) => (
              <div key={l}>
                <dt className="sr-only">{l}</dt>
                <dd className="font-display text-3xl text-gold-light">{n}</dd>
                <dd className="mt-1 text-[0.65rem] uppercase tracking-[0.18em] text-ivory/60">{l}</dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        <motion.div className="relative mx-auto w-full max-w-md lg:max-w-none" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          <motion.div style={{ y: imgY }} className="relative mx-auto aspect-[4/5] w-full max-w-[30rem]">
            <div className="absolute -inset-3 rounded-t-[999px] border border-gold/40" aria-hidden="true" />
            <div className="relative h-full overflow-hidden rounded-t-[999px] bg-plum shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)]">
              {image ? (
                <Image src={image.url} alt={image.alt} fill priority sizes="(min-width:1024px) 40vw, 90vw" className="object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center"><CrownMark className="h-20 w-28" /></div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-onyx/50 via-transparent to-transparent" aria-hidden="true" />
            </div>
            <motion.div
              className="absolute -left-4 bottom-16 rounded-sm border border-gold/30 bg-onyx/80 px-5 py-4 backdrop-blur-md sm:-left-10"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1.4, duration: 0.8 }}
            >
              <p className="text-[0.6rem] uppercase tracking-[0.25em] text-gold-light">Hand-inspected</p>
              <p className="mt-1 font-display text-2xl">Strand by strand</p>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
      <motion.div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[0.6rem] uppercase tracking-[0.3em] text-ivory/50 lg:flex" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }}>
        Scroll
        <span className="h-10 w-px overflow-hidden bg-ivory/20"><span className="block h-1/2 w-full animate-[float_2s_ease-in-out_infinite] bg-gold" /></span>
      </motion.div>
    </section>
  );
}
