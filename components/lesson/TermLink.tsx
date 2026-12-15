"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { glossaryById } from "@/content/glossary";

/** A glossary term inside lesson text; opens a small popover with the definition. */
export function TermLink({ id, children }: { id: string; children?: React.ReactNode }) {
  const entry = glossaryById.get(id);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!entry) {
    if (process.env.NODE_ENV !== "production")
      console.warn(`TermLink: unknown glossary id "${id}"`);
    return <>{children}</>;
  }

  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="font-medium text-accent-text underline decoration-dotted underline-offset-4"
      >
        {children ?? entry.term}
      </button>
      {open && (
        <span
          id={panelId}
          role="dialog"
          aria-label={entry.term}
          className="absolute left-0 top-full z-40 mt-2 block w-72 max-w-[85vw] rounded-lg border border-border bg-surface p-3 text-left text-sm shadow-lg"
        >
          <span className="block font-semibold">{entry.term}</span>
          <span className="mt-1 block">{entry.plain}</span>
          <span className="mt-2 block text-muted">
            <span className="font-semibold">Formally: </span>
            {entry.formal}
          </span>
          <Link
            href={`/glossary#${entry.id}`}
            className="mt-2 inline-block text-accent-text underline underline-offset-2"
          >
            Open in glossary
          </Link>
        </span>
      )}
    </span>
  );
}
