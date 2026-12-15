"use client";

import { ArrowRight, Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { parseFDs } from "@/engine/parse";
import type { Attr, FD, Relation } from "@/engine/types";
import { fmtFD, validateRelation } from "@/engine/util";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { FDGraph } from "./FDGraph";

export interface FDArrowBuilderProps {
  name: string;
  attrs: Attr[];
  initialFDs?: FD[];
  onChange?: (fds: FD[]) => void;
}

const toText = (fds: FD[]) => fds.map(fmtFD).join("\n").replaceAll("→", "->");
const same = (a: FD, b: FD) =>
  a.lhs.length === b.lhs.length &&
  a.rhs.length === b.rhs.length &&
  a.lhs.every((x) => b.lhs.includes(x)) &&
  a.rhs.every((x) => b.rhs.includes(x));

/**
 * Build FDs by clicking attributes, by dragging in the diagram, or by typing
 * "A, B -> C" — all three stay in sync (CLAUDE.md §7.3).
 */
export function FDArrowBuilder({ name, attrs, initialFDs = [], onChange }: FDArrowBuilderProps) {
  const [fds, setFds] = useState<FD[]>(initialFDs);
  const [text, setText] = useState(toText(initialFDs));
  const [error, setError] = useState<string | null>(null);
  const [lhs, setLhs] = useState<Attr[]>([]);
  const [rhs, setRhs] = useState<Attr[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const textId = useId();

  const commit = (next: FD[], fromText = false) => {
    setFds(next);
    if (!fromText) setText(toText(next));
    setError(null);
    onChange?.(next);
  };

  const add = (fd: FD) => {
    const nontrivial = fd.rhs.filter((a) => !fd.lhs.includes(a));
    if (nontrivial.length === 0) {
      setNote(
        `${fmtFD(fd)} is trivial — the right side is already on the left — so it isn't worth drawing.`,
      );
      return;
    }
    const clean = { lhs: fd.lhs, rhs: nontrivial };
    if (fds.some((f) => same(f, clean))) {
      setNote(`${fmtFD(clean)} is already in the list.`);
      return;
    }
    setNote(`Added ${fmtFD(clean)}.`);
    commit([...fds, clean]);
  };

  const onText = (value: string) => {
    setText(value);
    const r = parseFDs(value);
    if (!r.ok) {
      setError(`${r.error.message} (at character ${r.error.position + 1})`);
      return;
    }
    try {
      validateRelation({ name, attrs, fds: r.fds });
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    commit(r.fds, true);
  };

  const toggle = (list: Attr[], set: (v: Attr[]) => void, a: Attr) =>
    set(list.includes(a) ? list.filter((x) => x !== a) : [...list, a]);

  const relation: Relation = { name, attrs, fds };

  return (
    <div className="space-y-5 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-start">
        <ChipGroup
          label="Left side (knowing these…)"
          attrs={attrs}
          selected={lhs}
          onToggle={(a) => toggle(lhs, setLhs, a)}
        />
        <ArrowRight className="mx-auto hidden h-6 w-6 text-muted md:mt-8 md:block" aria-hidden />
        <ChipGroup
          label="Right side (…tells you exactly one of these)"
          attrs={attrs}
          selected={rhs}
          onToggle={(a) => toggle(rhs, setRhs, a)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          disabled={lhs.length === 0 || rhs.length === 0}
          onClick={() => {
            add({
              lhs: attrs.filter((a) => lhs.includes(a)),
              rhs: attrs.filter((a) => rhs.includes(a)),
            });
            setLhs([]);
            setRhs([]);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden /> Add dependency
        </Button>
        <p className="text-sm text-muted" role="status" aria-live="polite">
          {note ??
            (lhs.length && rhs.length
              ? `Will add ${fmtFD({ lhs, rhs })}`
              : "Pick at least one attribute on each side.")}
        </p>
      </div>

      <FDGraph relation={relation} hideList onConnectFD={add} />

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor={textId} className="text-sm font-semibold">
            Or type them (one per line, like <code className="font-mono">A, B -&gt; C</code>)
          </label>
          <textarea
            id={textId}
            value={text}
            onChange={(e) => onText(e.target.value)}
            rows={Math.max(4, fds.length + 1)}
            spellCheck={false}
            aria-invalid={!!error}
            aria-describedby={error ? `${textId}-err` : undefined}
            className="mt-1 w-full rounded-md border border-border-strong bg-surface p-2 font-mono text-sm"
          />
          {error && (
            <div id={`${textId}-err`} className="mt-2">
              <Callout tone="violation" title="Can't read that yet">
                {error}
              </Callout>
            </div>
          )}
        </div>
        <div>
          <p className="text-sm font-semibold">Dependencies ({fds.length})</p>
          <ul className="mt-1 space-y-1">
            {fds.map((fd, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-2 rounded-md border border-border px-2 py-1"
              >
                <code className="font-mono text-sm">{fmtFD(fd)}</code>
                <button
                  type="button"
                  aria-label={`Remove ${fmtFD(fd)}`}
                  onClick={() => commit(fds.filter((_, j) => j !== i))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-surface-2 hover:text-violation-text"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
            {fds.length === 0 && <li className="text-sm text-muted">None yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}

function ChipGroup({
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
