"use client";

import { MotionConfig } from "framer-motion";
import { useReducedMotion } from "./useHtmlPrefs";

/**
 * Applies the learner's reduce-motion choice to every Framer Motion animation.
 * Reduced: no movement, only fades/highlights (CLAUDE.md §6.4).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <MotionConfig
      reducedMotion={reduced ? "always" : "never"}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      {children}
    </MotionConfig>
  );
}
