import type { ReactNode } from "react";
import type { Tone } from "@/engine/types";
import { toneMeta } from "./ToneBadge";

/** A message box with a tone icon + label, announced politely when it changes. */
export function Callout({
  tone,
  title,
  children,
  live = false,
}: {
  tone: Tone;
  title?: string;
  children: ReactNode;
  live?: boolean;
}) {
  const m = toneMeta[tone];
  const Icon = m.icon;
  return (
    <div
      className={`flex gap-3 rounded-lg border-l-4 p-3 ${m.border} ${m.bg}`}
      role={live ? "status" : undefined}
      aria-live={live ? "polite" : undefined}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${m.text}`} aria-hidden />
      <div className="min-w-0">
        <p className={`font-semibold ${m.text}`}>{title ?? m.label}</p>
        <div className="mt-0.5 text-[0.95rem] text-text">{children}</div>
      </div>
    </div>
  );
}
