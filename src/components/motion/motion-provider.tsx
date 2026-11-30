"use client";
import { MotionConfig } from "motion/react";

/** reducedMotion="user" makes every motion component honour prefers-reduced-motion. */
export function MotionProvider({ nonce, children }: { nonce?: string; children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" nonce={nonce}>
      {children}
    </MotionConfig>
  );
}
