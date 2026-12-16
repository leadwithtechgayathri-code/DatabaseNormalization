"use client";

import { Database } from "lucide-react";
import { stageForModule, storeStages } from "@/datasets/store/storeMap";
import { ToneBadge } from "@/components/ui/ToneBadge";

/** "QuantixKart database so far" — the store's schema at the learner's point in the course. */
export function StoreMap({
  module,
  lesson,
  stageId,
  defaultOpen = true,
}: {
  module?: number;
  /** Lesson number within the module, for stages that start mid-module. */
  lesson?: number;
  stageId?: string;
  defaultOpen?: boolean;
}) {
  const stage =
    (stageId && storeStages.find((s) => s.id === stageId)) || stageForModule(module ?? 0, lesson);
  return (
    <details
      className="group rounded-xl border border-border bg-surface shadow-sm"
      open={defaultOpen}
    >
      <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 font-semibold">
        <Database className="h-5 w-5 text-accent" aria-hidden />
        QuantixKart database so far
        <span className="ml-auto text-sm font-normal text-muted">{stage.label}</span>
      </summary>
      <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2">
        {stage.tables.map((t) => (
          <div key={t.name} className="rounded-lg border border-border bg-surface-2 p-3">
            <p className="font-mono text-sm font-bold">{t.name}</p>
            <ul className="mt-2 space-y-1">
              {t.attrs.map((a) => {
                const fk = t.fks.find((f) => f.attrs.includes(a));
                return (
                  <li key={a} className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                    {a}
                    {t.pk.includes(a) && <ToneBadge tone="key" />}
                    {fk && <ToneBadge tone="fk" label={`FK → ${fk.references}`} />}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
