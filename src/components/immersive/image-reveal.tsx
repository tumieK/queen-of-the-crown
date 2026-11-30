"use client";
import Image from "next/image";
import { useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion, useInView } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Photograph that "unveils" (clip-path wipe) as it enters the viewport, then drifts
 * inside its frame while scrolling (parallax) — like walking past a display.
 */
export function ImageReveal({ src, alt, className, sizes = "100vw", priority, parallax = 12, from = "bottom" }: { src: string; alt: string; className?: string; sizes?: string; priority?: boolean; parallax?: number; from?: "bottom" | "left" | "right" }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : [`-${parallax}%`, `${parallax}%`]);
  const hidden = from === "bottom" ? "inset(100% 0% 0% 0%)" : from === "left" ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 0% 100%)";
  // Observe the unclipped outer wrapper: browsers treat an element hidden by its own
  // clip-path as not intersecting, so observing the clipped element would never fire.
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  return (
    <div ref={ref} className={cn("relative", className)}>
      <motion.div
        className="absolute inset-0 overflow-hidden bg-plum-deep [border-radius:inherit]"
        initial={{ clipPath: hidden }}
        animate={inView ? { clipPath: "inset(0% 0% 0% 0%)" } : undefined}
        transition={{ duration: 1.4, ease: [0.76, 0, 0.24, 1] }}
      >
        <motion.div className="absolute -inset-y-[15%] inset-x-0" style={{ y }}>
          <motion.div className="relative h-full w-full" initial={{ scale: 1.3 }} animate={inView ? { scale: 1 } : undefined} transition={{ duration: 2, ease: [0.22, 1, 0.36, 1] }}>
            <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}
