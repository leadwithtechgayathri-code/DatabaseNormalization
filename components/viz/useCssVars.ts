"use client";

import { useMemo } from "react";
import { useTheme } from "@/components/layout/useHtmlPrefs";

/** Resolve CSS custom properties to concrete colours (SVG attributes can't use var()). */
export function useCssVars<K extends string>(names: readonly K[]): Record<K, string> {
  const theme = useTheme();
  const key = names.join(",");
  return useMemo(() => {
    const out = {} as Record<K, string>;
    const style =
      typeof document !== "undefined" && theme ? getComputedStyle(document.documentElement) : null;
    for (const n of key.split(",") as K[])
      out[n] = style?.getPropertyValue(`--${n}`).trim() || "#64748b";
    return out;
  }, [theme, key]);
}
