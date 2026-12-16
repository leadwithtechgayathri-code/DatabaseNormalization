"use client";

import { useMemo } from "react";
import { CircleCheck } from "lucide-react";
import { chase, fmtSymbol, type ChasePart, type ChaseSnapshot } from "@/engine/chase";
import type { Attr, Relation } from "@/engine/types";
import { ScrollX } from "@/components/ui/ScrollX";
import { Callout } from "@/components/ui/Callout";
import { StepPlayer } from "./StepPlayer";

export interface ChaseTableauProps {
  /** The original table and its rules. */
  relation: Relation;
  /** The new tables, as column lists or named parts. */
  parts: (ChasePart | Attr[])[];
  label?: string;
}

/**
 * The lossless-join test as an animated tableau (CLAUDE.md §7.7): one row per new table,
 * symbols equated rule by rule, ending in "a row of all a's → lossless" (or not).
 * All symbols and steps come from the engine's chase trace.
 */
export function ChaseTableau({ relation, parts, label }: ChaseTableauProps) {
  const trace = useMemo(() => chase(relation, parts), [relation, parts]);
  const last = trace.steps.length - 1;
  const name =
    label ??
    `Lossless-join test for ${relation.name} split into ${trace.steps[0] ? (trace.steps[0].snapshot as ChaseSnapshot).rows.join(", ") : ""}`;
  return (
    <StepPlayer
      label={name}
      steps={trace.steps}
      render={(step, i) => {
        const snap = step.snapshot as ChaseSnapshot | undefined;
        if (!snap) return null;
        const changed = new Set(snap.changed.map(([r, c]) => `${r}:${c}`));
        const focusCols = new Set(step.highlight?.attrs ?? []);
        const fullRow = i === last ? trace.result.fullRow : null;
        return (
          <div className="space-y-3">
            <ScrollX label={`Tableau: ${name}, step ${i + 1}`}>
              <table className="w-full border-collapse text-sm">
                <caption className="mb-2 text-left text-sm font-semibold">
                  Tableau: one row per new table
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="border-b border-border px-2 py-1.5 text-left">
                      Table
                    </th>
                    {snap.attrs.map((a) => (
                      <th
                        key={a}
                        scope="col"
                        className={`border-b border-border px-2 py-1.5 text-left font-mono text-xs ${
                          focusCols.has(a) ? "bg-accent/10 text-accent-text" : ""
                        }`}
                      >
                        {a}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {snap.tableau.map((row, r) => (
                    <tr
                      key={snap.rows[r]}
                      className={fullRow === r ? "bg-fixed/10 outline-2 outline-fixed" : ""}
                    >
                      <th scope="row" className="border-b border-border px-2 py-1.5 text-left">
                        <span className="font-mono text-xs font-semibold">{snap.rows[r]}</span>
                        {fullRow === r && (
                          <span className="ml-1 inline-flex items-center gap-1 text-xs text-fixed-text">
                            <CircleCheck className="h-3.5 w-3.5" aria-hidden /> all a
                          </span>
                        )}
                      </th>
                      {row.map((sym, c) => {
                        const isA = sym === "a";
                        const isChanged = changed.has(`${r}:${c}`);
                        return (
                          <td
                            key={c}
                            className={`border-b border-border px-2 py-1.5 font-mono transition-colors duration-300 ${
                              isA ? "bg-fixed/10 font-semibold text-fixed-text" : "text-muted"
                            } ${isChanged ? "outline-2 -outline-offset-2 outline-accent" : ""}`}
                          >
                            {isA && <CircleCheck className="mr-1 inline h-3 w-3" aria-hidden />}
                            {fmtSymbol(sym)}
                            {isChanged && <span className="sr-only"> (changed)</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollX>
            <p className="text-xs text-muted">
              <CircleCheck className="mr-1 inline h-3.5 w-3.5 text-fixed-text" aria-hidden />
              “a” = this column is known from the original row. “b” = unknown, different per row.
              Outlined cells changed in this step.
            </p>
            {i === last &&
              (trace.result.lossless ? (
                <Callout tone="fixed" title="Lossless ✓">
                  Row {snap.rows[trace.result.fullRow!]} became all “a”s, so joining{" "}
                  {snap.rows.join(", ")} always gives back exactly the original rows.
                </Callout>
              ) : (
                <Callout tone="violation" title="Lossy ✗">
                  No row became all “a”s. Joining {snap.rows.join(", ")} can create rows that were
                  never in {relation.name} (spurious rows).
                </Callout>
              ))}
          </div>
        );
      }}
    />
  );
}
