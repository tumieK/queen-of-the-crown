"use client";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { cn } from "@/lib/utils";

/** Giant outlined word drifting behind a section heading (as on the coffee-shop reference), with the real heading on top. */
export function OutlineTitle({ outline, eyebrow, title, light = false, align = "center" }: { outline: string; eyebrow?: string; title: string; light?: boolean; align?: "center" | "left" }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], ["8%", "-8%"]);
  return (
    <div ref={ref} className={cn("relative mb-12 sm:mb-16", align === "center" ? "text-center" : "")}>
      <motion.p
        aria-hidden="true"
        style={{ x, WebkitTextStroke: `1px ${light ? "rgba(232,207,159,0.35)" : "rgba(138,106,53,0.35)"}` }}
        className={cn("pointer-events-none select-none whitespace-nowrap font-display text-[18vw] font-semibold uppercase leading-none text-transparent sm:text-[11vw]", align === "center" ? "absolute inset-x-0 top-1/2 -translate-y-1/2" : "absolute -left-2 top-1/2 -translate-y-1/2")}
      >
        {outline}
      </motion.p>
      <div className="relative">
        {eyebrow && <p className={cn("eyebrow mb-3", light && "text-gold-light")}>{eyebrow}</p>}
        <motion.h2
          className={cn("text-4xl leading-tight sm:text-6xl", light ? "text-ivory" : "text-onyx")}
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        >
          {title}
        </motion.h2>
      </div>
    </div>
  );
}
