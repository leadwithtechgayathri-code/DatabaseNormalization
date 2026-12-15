"use client";

import { Search, Undo2 } from "lucide-react";
import { useState } from "react";
import { checkFDOnRows, type FDDataCheck } from "@/engine/detect";
import type { Attr, FD, Row } from "@/engine/types";
import { fmtFD } from "@/engine/util";
import { AnimatedTable } from "./AnimatedTable";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";

export interface DependencyDetectiveProps {
  name: string;
  attrs: Attr[];
  rows: Row[];
  /** Suggested guesses shown as quick buttons. */
  suggestions?: FD[];
}

interface Guess {
  fd: FD;
  check: FDDataCheck;
}

/**
 * Learners guess FDs and test them against sample rows (CLAUDE.md §7.9).
 * Wrong guesses show the two rows that disprove them. Right-looking guesses
 * come with the key lesson: data can disprove an FD, never prove it.
 */
export function DependencyDetective({
  name,
  attrs,
  rows,
  suggestions = [],
}: DependencyDetectiveProps) {
  const [lhs, setLhs] = useState<Attr[]>([]);
  const [rhs, setRhs] = useState<Attr[]>([]);
  const [current, setCurrent] = useState<Guess | null>(null);
  const [history, setHistory] = useState<Guess[]>([]);

  const test = (fd: FD) => {
    const g = { fd, check: checkFDOnRows(fd, rows) };
    setCurrent(g);
    setHistory((h) => [g, ...h.filter((x) => fmtFD(x.fd) !== fmtFD(fd))].slice(0, 8));
  };

  const ce = current?.check.counterExample;
  const cellTones: Record<string, "violation" | "info"> = {};
  if (current && ce) {
    for (const r of ce) {
      for (const a of current.fd.lhs) cellTones[`${r}:${a}`] = "info";
      for (const a of current.check.differing ?? []) cellTones[`${r}:${a}`] = "violation";
    }
  }

  const pick = (list: Attr[], set: (v: Attr[]) => void, a: Attr) => {
    set(
      list.includes(a)
        ? list.filter((x) => x !== a)
        : attrs.filter((x) => x === a || list.includes(x)),
    );
    setCurrent(null);
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="grid gap-4 md:grid-cols-2">
        <Picker
          label="If I know…"
          attrs={attrs}
          selected={lhs}
          onToggle={(a) => pick(lhs, setLhs, a)}
        />
        <Picker
          label="…do I know exactly one…?"
          attrs={attrs}
          selected={rhs}
          onToggle={(a) => pick(rhs, setRhs, a)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="primary"
          disabled={!lhs.length || !rhs.length}
          onClick={() => test({ lhs, rhs: rhs.filter((a) => !lhs.includes(a)) })}
        >
          <Search className="h-4 w-4" aria-hidden /> Test{" "}
          {lhs.length && rhs.length ? fmtFD({ lhs, rhs }) : "my guess"}
        </Button>
        {suggestions.map((fd) => (
          <Button key={fmtFD(fd)} variant="ghost" onClick={() => test(fd)}>
            <code className="font-mono text-xs">{fmtFD(fd)}</code>
          </Button>
        ))}
        {current && (
          <Button variant="ghost" onClick={() => setCurrent(null)}>
            <Undo2 className="h-4 w-4" aria-hidden /> Clear
          </Button>
        )}
      </div>

      {current && (
        <Callout
          tone={current.check.consistent ? "fixed" : "violation"}
          title={
            current.check.consistent
              ? `Not disproved: ${fmtFD(current.fd)}`
              : `Disproved: ${fmtFD(current.fd)}`
          }
          live
        >
          {current.check.reason}
        </Callout>
      )}

      <AnimatedTable
        caption={`${name} — sample rows`}
        attrs={attrs}
        rows={rows}
        cellTones={cellTones}
        rowTones={ce ? { [ce[0]]: "violation", [ce[1]]: "violation" } : {}}
      />

      {history.length > 0 && (
        <div>
          <p className="text-sm font-semibold">Your guesses</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {history.map((g) => (
              <li
                key={fmtFD(g.fd)}
                className={`rounded-full border px-3 py-1 font-mono text-xs ${
                  g.check.consistent
                    ? "border-fixed text-fixed-text"
                    : "border-violation text-violation-text line-through"
                }`}
              >
                {fmtFD(g.fd)}
                <span className="sr-only">
                  {g.check.consistent ? " — not disproved" : " — disproved"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Callout tone="info" title="Remember">
        Data can <strong>disprove</strong> a dependency (two rows that disagree), but it can never{" "}
        <strong>prove</strong> one — tomorrow&apos;s row might break it. Real dependencies come from
        the store&apos;s business rules.
      </Callout>
    </div>
  );
}

function Picker({
  label,
  attrs,
  selected,
  onToggle,
}: {
  label: string;
  attrs: Attr[];
  selected: Attr[];
  onToggle: (a: Attr) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {attrs.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={selected.includes(a)}
            onClick={() => onToggle(a)}
            className="rounded-full border border-border-strong px-3 py-1 font-mono text-xs hover:bg-surface-2 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            {a}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
