"use client";

import { Moon, Sun } from "lucide-react";
import { useProgress, type Theme } from "@/store/progress";
import { useTheme } from "./useHtmlPrefs";

export function ThemeToggle() {
  const setTheme = useProgress((s) => s.setTheme);
  const theme = useTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${next} theme`;

  return (
    <button
      type="button"
      onClick={() => {
        document.documentElement.dataset.theme = next;
        setTheme(next);
      }}
      aria-label={label}
      title={label}
      className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-text"
    >
      {theme === "dark" ? (
        <Sun className="h-5 w-5" aria-hidden />
      ) : (
        <Moon className="h-5 w-5" aria-hidden />
      )}
    </button>
  );
}
