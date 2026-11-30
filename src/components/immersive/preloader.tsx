"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CrownMark } from "@/components/ui/logo";

/**
 * "Opening the boutique doors": shown once per browser session.
 * A counter fills, then two lacquered doors part to reveal the store.
 */
export function Preloader() {
  // Rendered on the server so the doors cover the very first paint (no flash of the page).
  // An inline script in the root layout adds `qotc-entered` to <html> for returning visitors,
  // which hides this overlay via CSS before anything is painted.
  const [show, setShow] = useState(true);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (document.documentElement.classList.contains("qotc-entered")) { setShow(false); return; }
    sessionStorage.setItem("qotc_entered", "1");
    window.__lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1600);
      setCount(Math.round((1 - Math.pow(1 - p, 3)) * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setShow(false), 250);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <AnimatePresence initial={false} onExitComplete={() => { document.documentElement.style.overflow = ""; window.__lenis?.start(); }}>
      {show && (
        <motion.div key="preloader" className="qotc-preloader fixed inset-0 z-[200] flex" aria-hidden="true" exit={{ pointerEvents: "none" }}>
          {[0, 1].map((side) => (
            <motion.div
              key={side}
              className="relative h-full w-1/2 overflow-hidden bg-gradient-to-b from-plum-deep to-onyx"
              initial={{ x: 0 }}
              exit={{ x: side === 0 ? "-100%" : "100%" }}
              transition={{ duration: 1.3, ease: [0.76, 0, 0.24, 1] }}
            >
              {/* door panelling */}
              <div className={`absolute inset-y-[8%] ${side === 0 ? "right-6 left-[12%]" : "left-6 right-[12%]"} border border-gold/25`} />
              <div className={`absolute inset-y-[14%] ${side === 0 ? "right-12 left-[18%]" : "left-12 right-[18%]"} border border-gold/15`} />
              <div className={`absolute top-1/2 h-24 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b from-gold-light via-gold to-gold-deep ${side === 0 ? "right-10" : "left-10"}`} />
              <div className={`absolute inset-y-0 w-px bg-gold/60 ${side === 0 ? "right-0" : "left-0"}`} />
            </motion.div>
          ))}
          <motion.div className="absolute inset-0 flex flex-col items-center justify-center text-ivory" exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.4 }}>
            <CrownMark className="h-12 w-16 animate-crown" />
            <p className="mt-6 font-display text-3xl tracking-[0.3em]">QUEEN <span className="italic text-gold-light tracking-[0.1em]">of the</span> CROWN</p>
            <p className="mt-8 font-display text-6xl tabular-nums text-gold-light">{count}<span className="text-2xl">%</span></p>
            <p className="eyebrow mt-3 text-ivory/50">Opening the boutique</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
