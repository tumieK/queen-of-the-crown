"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Stars } from "@/components/ui/misc";

interface T { id: string; author: string; location: string | null; quote: string; rating: number }

export function Testimonials({ items }: { items: T[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (paused || reduce || items.length < 2) return;
    const id = setInterval(() => setI((x) => (x + 1) % items.length), 6500);
    return () => clearInterval(id);
  }, [paused, reduce, items.length]);
  if (!items.length) return null;
  const t = items[i];
  return (
    <div className="mx-auto max-w-3xl text-center" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="relative min-h-[15rem] sm:min-h-[13rem]" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.figure key={t.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <Stars rating={t.rating} />
            <blockquote className="mt-6 font-display text-2xl leading-snug text-onyx sm:text-3xl">&ldquo;{t.quote}&rdquo;</blockquote>
            <figcaption className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-gold-deep">
              {t.author}{t.location && <span className="text-muted"> · {t.location}</span>}
            </figcaption>
          </motion.figure>
        </AnimatePresence>
      </div>
      <div className="mt-8 flex justify-center gap-2" role="tablist" aria-label="Choose testimonial">
        {items.map((x, idx) => (
          <button key={x.id} role="tab" aria-selected={idx === i} aria-label={`Testimonial ${idx + 1}`} onClick={() => setI(idx)} className="p-1.5">
            <span className={`block h-1 rounded-full transition-all duration-500 ${idx === i ? "w-8 bg-gold-deep" : "w-3 bg-sand"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
