"use client";

import { RotateCcw } from "lucide-react";
import { site } from "@/config/site";
import { useProgress } from "@/store/progress";

export function Footer() {
  const reset = useProgress((s) => s.reset);

  return (
    <footer className="mt-16 border-t border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          {site.name} — {site.tagline}. Built by {site.author}. Your progress stays in this browser.
        </p>
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                "Reset all your progress? Completed lessons and quiz scores will be cleared.",
              )
            )
              reset();
          }}
          className="inline-flex shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-md px-2 py-1 hover:bg-surface-2 hover:text-text"
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> Reset progress
        </button>
      </div>
    </footer>
  );
}
