"use client";

import { useMemo, useState } from "react";
import { closure, type ClosureSnapshot } from "@/engine/closure";
import type { Attr, FD } from "@/engine/types";
import { fdId, fmtFD, fmtSet } from "@/engine/util";
import { StepPlayer } from "./StepPlayer";
import { AttrChips } from "./AttrChips";

export interface ClosureStepperProps {
  attrs: Attr[];
  fds: FD[];
  /** Starting set X. */
  initial: Attr[];
  /** Let the learner change X. */
  editable?: boolean;
}

/** Animates X⁺ growing one FD at a time (CLAUDE.md §7.4). */
export function ClosureStepper({ attrs, fds, initial, editable = true }: ClosureStepperProps) {
  const [x, setX] = useState<Attr[]>(initial);
  const trace = useMemo(() => closure(x, fds), [x, fds]);

  return (
    <div className="space-y-4">
      {editable && (
        <fieldset>
          <legend className="text-sm font-semibold">Start from X =</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {attrs.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={x.includes(a)}
                onClick={() =>
                  setX(
                    x.includes(a)
                      ? x.filter((b) => b !== a)
                      : attrs.filter((b) => b === a || x.includes(b)),
                  )
                }
                className="rounded-full border border-border-strong px-3 py-1 font-mono text-xs hover:bg-surface-2 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent"
              >
                {a}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {x.length === 0 ? (
        <p className="text-muted">Pick at least one attribute to start from.</p>
      ) : (
        <StepPlayer
          key={x.join(",")}
          label={`Closure of ${fmtSet(x)}`}
          steps={trace.steps}
          render={(step) => {
            const snap = step.snapshot as ClosureSnapshot;
            const tones = Object.fromEntries(
              snap.closure.map((a) => [
                a,
                snap.added.includes(a) ? ("fixed" as const) : ("info" as const),
              ]),
            );
            const hot = step.highlight?.fds ?? [];
            return (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-sm font-semibold">
                    {fmtSet(x)}⁺ so far{" "}
                    <span className="font-normal text-muted">(new this step marked Fixed)</span>
                  </p>
                  <AttrChips attrs={snap.closure} tones={tones} label="Closure so far" />
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold">Dependencies</p>
                  <ul className="space-y-1">
                    {fds.map((fd) => {
                      const id = fdId(fd);
                      const active = hot.includes(id);
                      const usable = fd.lhs.every((a) => snap.closure.includes(a));
                      return (
                        <li
                          key={id}
                          className={`rounded-md border px-2 py-1 font-mono text-sm ${
                            active
                              ? "border-accent bg-accent/10 font-bold"
                              : usable
                                ? "border-border"
                                : "border-border text-muted"
                          }`}
                        >
                          {fmtFD(fd)}
                          {active && (
                            <span className="ml-2 font-sans text-xs text-accent-text">
                              ← applied now
                            </span>
                          )}
                          {!active && usable && (
                            <span className="sr-only"> (left side is in the set)</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
