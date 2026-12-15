"use client";

import { useSyncExternalStore } from "react";

/** Subscribe to changes of <html data-theme / data-motion> and the OS motion setting. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-motion"],
  });
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    mq.removeEventListener("change", onChange);
  };
}

/** Current theme, or null during server render. */
export function useTheme(): "light" | "dark" | null {
  return useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => null,
  );
}

/** Effective reduce-motion setting: the learner's choice, else the OS preference. */
export function readReducedMotion(): boolean {
  const m = document.documentElement.dataset.motion;
  if (m === "reduce") return true;
  if (m === "full") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useReducedMotion(): boolean | null {
  return useSyncExternalStore(subscribe, readReducedMotion, () => null);
}
