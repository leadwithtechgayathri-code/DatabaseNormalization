"use client";

import { useMemo } from "react";
import { candidateKeys, keyBuckets, type KeySnapshot } from "@/engine/keys";
import type { Relation } from "@/engine/types";
import { fmtSet } from "@/engine/util";
import { StepPlayer } from "./StepPlayer";
import { AttrChips } from "./AttrChips";
import { ToneBadge } from "@/components/ui/ToneBadge";

/** Finds every candidate key with the must / never / maybe shortcut (CLAUDE.md §7.5). */
export function KeyFinder({ relation }: { relation: Relation }) {
  const trace = useMemo(() => candidateKeys(relation), [relation]);
  const buckets = useMemo(() => keyBuckets(relation), [relation]);

  return (
    <StepPlayer
      label={`Candidate keys of ${relation.name}`}
      steps={trace.steps}
      render={(step) => {
        const snap = step.snapshot as Partial<KeySnapshot> | undefined;
        const testing = snap?.testing ?? [];
        const keys = snap?.keys ?? [];
        return (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Bucket
                title="Must be in every key"
                hint="never on the right"
                attrs={buckets.mustBeInKey}
                tone="key"
              />
              <Bucket title="Never in a key" hint="only on the right" attrs={buckets.neverInKey} />
              <Bucket title="Still to test" hint="on both sides" attrs={buckets.maybe} />
            </div>
            {testing.length > 0 && (
              <div className="rounded-lg border border-border p-3">
                <p className="text-sm">
                  Testing <code className="font-mono font-semibold">{fmtSet(testing)}</code> →{" "}
                  <code className="font-mono">
                    {fmtSet(testing)}⁺ = {fmtSet(snap?.closure ?? [])}
                  </code>
                </p>
                <div className="mt-2">
                  <AttrChips
                    attrs={relation.attrs}
                    tones={Object.fromEntries(
                      relation.attrs
                        .filter((a) => snap?.closure?.includes(a))
                        .map((a) => [
                          a,
                          testing.includes(a) ? ("key" as const) : ("fixed" as const),
                        ]),
                    )}
                    label="Attributes reached"
                  />
                </div>
              </div>
            )}
            <div>
              <p className="text-sm font-semibold">Candidate keys found</p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {keys.length === 0 && <li className="text-sm text-muted">None yet.</li>}
                {keys.map((k) => (
                  <li key={k.join(",")} className="flex items-center gap-1">
                    <ToneBadge tone="key" label="Key" />
                    <code className="font-mono text-sm">{fmtSet(k)}</code>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
      }}
    />
  );
}

function Bucket({
  title,
  hint,
  attrs,
  tone,
}: {
  title: string;
  hint: string;
  attrs: string[];
  tone?: "key";
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-2 p-3">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mb-2 text-xs text-muted">{hint}</p>
      {attrs.length ? (
        <AttrChips
          attrs={attrs}
          tones={tone ? Object.fromEntries(attrs.map((a) => [a, tone])) : {}}
          label={title}
        />
      ) : (
        <p className="text-sm text-muted">none</p>
      )}
    </div>
  );
}
