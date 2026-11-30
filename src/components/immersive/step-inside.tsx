"use client";
import Image from "next/image";
import { useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion, useMotionTemplate } from "motion/react";

/**
 * "Step inside": a pinned section where the boutique interior sits behind an arched
 * doorway. Scrolling walks you through the door — the arch opens to fill the screen
 * while the photo moves towards you.
 */
export function StepInside({ image, credit }: { image: { url: string; alt: string }; credit?: string | null }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useTransform(scrollYProgress, [0.05, 0.7], [0, 1], { clamp: true });
  const insetX = useTransform(p, [0, 1], reduce ? [0, 0] : [33, 0]);
  const insetY = useTransform(p, [0, 1], reduce ? [0, 0] : [14, 0]);
  const radius = useTransform(p, [0, 1], reduce ? [0, 0] : [50, 0]);
  const clip = useMotionTemplate`inset(${insetY}% ${insetX}% 0% ${insetX}% round ${radius}vw ${radius}vw 0 0)`;
  const scale = useTransform(p, [0, 1], [reduce ? 1 : 1.35, 1]);
  const introOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);
  const welcomeOpacity = useTransform(scrollYProgress, [0.62, 0.8], [0, 1]);
  const welcomeY = useTransform(scrollYProgress, [0.62, 0.85], [40, 0]);

  return (
    <section ref={ref} id="boutique" className="relative h-[260vh] bg-ivory" aria-label="Step inside the boutique">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <motion.div style={{ opacity: introOpacity }} className="absolute inset-x-0 top-[6vh] z-10 text-center">
          <p className="eyebrow">The boutique</p>
          <p className="mt-2 font-display text-4xl sm:text-6xl">Step inside</p>
        </motion.div>
        <motion.div className="absolute inset-0" style={{ clipPath: clip }}>
          <motion.div className="absolute inset-0" style={{ scale }}>
            <Image src={image.url} alt={image.alt} fill sizes="100vw" className="object-cover" />
          </motion.div>
          <div className="absolute inset-0 bg-gradient-to-t from-onyx/80 via-onyx/10 to-transparent" />
        </motion.div>
        <motion.div style={{ opacity: welcomeOpacity, y: welcomeY }} className="absolute inset-x-0 bottom-[10vh] z-10 text-center text-ivory">
          <p className="eyebrow text-gold-light">Welcome, Queen</p>
          <p className="mx-auto mt-3 max-w-2xl px-6 font-display text-4xl leading-tight sm:text-6xl">Every strand on our wall is hand-inspected before it reaches you.</p>
        </motion.div>
        {credit && <p className="absolute bottom-2 right-3 z-10 text-[0.6rem] text-ivory/50">Photo: {credit}</p>}
      </div>
    </section>
  );
}
