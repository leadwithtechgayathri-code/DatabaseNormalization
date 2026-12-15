"use client";

import { Pause, Play } from "lucide-react";
import { useProgress } from "@/store/progress";
import { useReducedMotion } from "./useHtmlPrefs";

export function MotionToggle() {
  const setReduceMotion = useProgress((s) => s.setReduceMotion);
  const reduced = useReducedMotion();
  const label = reduced ? "Turn animations back on" : "Reduce motion";

  return (
    <button
      type="button"
      aria-pressed={reduced ?? false}
      aria-label={label}
      title={label}
      onClick={() => {
        const next = !reduced;
        document.documentElement.dataset.motion = next ? "reduce" : "full";
        setReduceMotion(next);
      }}
      className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-text aria-pressed:text-accent-text"
    >
      {reduced ? (
        <Play className="h-5 w-5" aria-hidden />
      ) : (
        <Pause className="h-5 w-5" aria-hidden />
      )}
    </button>
  );
}
