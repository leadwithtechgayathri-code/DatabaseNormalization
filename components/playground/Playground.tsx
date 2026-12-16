"use client";

import { Component, useId, useMemo, useState, type ReactNode } from "react";
import {
  Calculator,
  Database,
  GitMerge,
  KeyRound,
  ListChecks,
  Scissors,
  Sparkles,
} from "lucide-react";
import { detectorPresets, presetById } from "@/datasets/detectorPresets";
import { decompose2NF, decomposeBCNF, synthesize3NF } from "@/engine/decompose";
import { parseAttrs, parseFDs } from "@/engine/parse";
import type { FD, Relation } from "@/engine/types";
import { fmtFD, fmtList, validateRelation } from "@/engine/util";
import { ClosureStepper } from "@/components/viz/ClosureStepper";
import { KeyFinder } from "@/components/viz/KeyFinder";
import { NFReport } from "@/components/viz/NFDetector";
import { DecompositionView } from "@/components/viz/DecompositionView";
import { MinimalCoverSteps } from "@/components/lesson/presets/closure";
import { ChaseTableau } from "@/components/viz/ChaseTableau";
import { SQLConsole } from "@/components/viz/SQLConsole";
import { candidateKeys } from "@/engine/keys";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Tabs } from "@/components/ui/Tabs";

type Tool = "closure" | "keys" | "cover" | "nf" | "decompose" | "chase" | "sql";
type Split = "2NF" | "3NF" | "BCNF";

const fdText = (fds: FD[]) => fds.map(fmtFD).join("\n");

/**
 * Free sandbox (CLAUDE.md §10): enter any table and its rules, or start from a course table,
 * then use every tool on it. All results come from the engine.
 */
export function Playground() {
  const id = useId();
  const [presetId, setPresetId] = useState("orders1NF");
  const start = presetById.get(presetId);
  const [name, setName] = useState(start?.relation.name ?? "R");
  const [attrsText, setAttrsText] = useState(fmtList(start?.relation.attrs ?? []));
  const [fdsText, setFdsText] = useState(fdText(start?.relation.fds ?? []));
  const [tool, setTool] = useState<Tool>("nf");

  const load = (pid: string) => {
    setPresetId(pid);
    const p = presetById.get(pid);
    if (!p) return;
    setName(p.relation.name);
    setAttrsText(fmtList(p.relation.attrs));
    setFdsText(fdText(p.relation.fds));
  };

  const input = useMemo((): { relation: Relation; fromPreset: boolean } | { error: string } => {
    const attrs = parseAttrs(attrsText);
    if (!attrs.length) return { error: "List the table's columns, separated by commas." };
    let fds: FD[] = [];
    if (fdsText.trim()) {
      const r = parseFDs(fdsText);
      if (!r.ok) return { error: r.error.message };
      fds = r.fds;
    }
    // Keep the preset's sample rows (and 1NF/naming settings) while its columns and rules are unchanged.
    const p = presetById.get(presetId);
    const same =
      !!p && fmtList(attrs) === fmtList(p.relation.attrs) && fdText(fds) === fdText(p.relation.fds);
    const relation: Relation = {
      name: name.trim() || "R",
      attrs,
      fds,
      rows: same ? p!.relation.rows : undefined,
      // Multivalued and join dependencies come only from the course tables.
      ...(same && p!.relation.mvds ? { mvds: p!.relation.mvds } : {}),
      ...(same && p!.relation.jds ? { jds: p!.relation.jds } : {}),
    };
    try {
      validateRelation(relation);
    } catch (e) {
      return { error: (e as Error).message };
    }
    return { relation, fromPreset: same };
  }, [attrsText, fdsText, name, presetId]);

  const rel = "error" in input ? null : input.relation;
  const settings =
    rel && "fromPreset" in input && input.fromPreset ? presetById.get(presetId) : undefined;
  const relKey = rel ? `${rel.name}|${fmtList(rel.attrs)}|${rel.fds.map(fmtFD).join(";")}` : "";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <section aria-labelledby={`${id}-table`} className="space-y-3">
        <h2 id={`${id}-table`} className="text-xl font-bold">
          Your table
        </h2>
        <label htmlFor={`${id}-start`} className="block text-sm font-semibold">
          Start from
        </label>
        <select
          id={`${id}-start`}
          value={presetId}
          onChange={(e) => load(e.target.value)}
          className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-sm"
        >
          {(["store", "elsewhere"] as const).map((g) => (
            <optgroup key={g} label={g === "store" ? "QuantixKart" : "Try it elsewhere"}>
              {detectorPresets
                .filter((p) => p.group === g)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <Button
          variant="ghost"
          className="-ml-2"
          onClick={() => {
            setName("R");
            setAttrsText("A, B, C, D, E");
            setFdsText("A -> B\nB -> C\nC, D -> E");
          }}
        >
          Start from a blank R(A, B, C, D, E)
        </Button>

        <label htmlFor={`${id}-name`} className="block text-sm font-semibold">
          Table name
        </label>
        <input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          spellCheck={false}
          className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 font-mono text-sm"
        />
        <label htmlFor={`${id}-attrs`} className="block text-sm font-semibold">
          Columns <span className="font-normal text-muted">(comma-separated)</span>
        </label>
        <textarea
          id={`${id}-attrs`}
          value={attrsText}
          onChange={(e) => setAttrsText(e.target.value)}
          rows={3}
          spellCheck={false}
          className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 font-mono text-sm"
        />
        <label htmlFor={`${id}-fds`} className="block text-sm font-semibold">
          Dependencies{" "}
          <span className="font-normal text-muted">(one per line, like A, B -&gt; C)</span>
        </label>
        <textarea
          id={`${id}-fds`}
          value={fdsText}
          onChange={(e) => setFdsText(e.target.value)}
          rows={6}
          spellCheck={false}
          className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 font-mono text-sm"
        />
        <p className="text-sm text-muted" aria-live="polite">
          {rel
            ? rel.rows
              ? `Sample rows: ${rel.rows.length} (from the course table).`
              : "No sample rows: you changed the course table, so tools work from the rules alone."
            : ""}
        </p>
      </section>

      <section aria-labelledby={`${id}-tools`} className="min-w-0 space-y-3">
        <h2 id={`${id}-tools`} className="text-xl font-bold">
          Tools
        </h2>
        {"error" in input ? (
          <div aria-live="polite">
            <Callout tone="violation" title="Can't read that yet">
              {input.error}
            </Callout>
          </div>
        ) : (
          <Tabs
            label="Playground tools"
            value={tool}
            onChange={(t) => setTool(t as Tool)}
            tabs={[
              {
                id: "nf",
                label: (
                  <>
                    <ListChecks className="h-4 w-4" aria-hidden /> Normal form
                  </>
                ),
              },
              {
                id: "closure",
                label: (
                  <>
                    <Calculator className="h-4 w-4" aria-hidden /> Closure
                  </>
                ),
              },
              {
                id: "keys",
                label: (
                  <>
                    <KeyRound className="h-4 w-4" aria-hidden /> Keys
                  </>
                ),
              },
              {
                id: "cover",
                label: (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden /> Minimal cover
                  </>
                ),
              },
              {
                id: "decompose",
                label: (
                  <>
                    <Scissors className="h-4 w-4" aria-hidden /> Decompose
                  </>
                ),
              },
              {
                id: "chase",
                label: (
                  <>
                    <GitMerge className="h-4 w-4" aria-hidden /> Lossless test
                  </>
                ),
              },
              {
                id: "sql",
                label: (
                  <>
                    <Database className="h-4 w-4" aria-hidden /> SQL
                  </>
                ),
              },
            ]}
          >
            <ToolBoundary key={`${tool}|${relKey}`}>
              {tool === "nf" && <NFReport relation={rel!} settings={settings} />}
              {tool === "closure" && (
                <ClosureStepper
                  attrs={rel!.attrs}
                  fds={rel!.fds}
                  initial={rel!.attrs.slice(0, 1)}
                />
              )}
              {tool === "keys" && <KeyFinder relation={rel!} />}
              {tool === "cover" && <MinimalCoverSteps fds={rel!.fds} />}
              {tool === "decompose" && <DecomposeTool relation={rel!} naming={settings?.naming} />}
              {tool === "chase" && <ChaseTool relation={rel!} naming={settings?.naming} />}
              {tool === "sql" && <SQLTool relation={rel!} naming={settings?.naming} />}
            </ToolBoundary>
          </Tabs>
        )}
      </section>
    </div>
  );
}

function DecomposeTool({
  relation,
  naming,
}: {
  relation: Relation;
  naming?: Parameters<typeof synthesize3NF>[1];
}) {
  const [split, setSplit] = useState<Split>("3NF");
  const trace = useMemo(() => {
    const f = split === "2NF" ? decompose2NF : split === "3NF" ? synthesize3NF : decomposeBCNF;
    return f(relation, naming ?? {});
  }, [relation, naming, split]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Decomposition method">
        {(["2NF", "3NF", "BCNF"] as const).map((s) => (
          <Button
            key={s}
            aria-pressed={split === s}
            onClick={() => setSplit(s)}
            className="aria-pressed:border-accent aria-pressed:bg-accent/10"
          >
            {s === "2NF" ? "2NF split" : s === "3NF" ? "3NF synthesis" : "BCNF split"}
          </Button>
        ))}
      </div>
      <DecompositionView
        key={split}
        source={relation}
        trace={trace}
        label={`${split} decomposition of ${relation.name}`}
        showRows={!!relation.rows}
      />
    </div>
  );
}

/** Shows an engine error (e.g. too many columns) instead of breaking the page. */
class ToolBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: Error) {
    return { error: e.message };
  }
  render() {
    return this.state.error ? (
      <Callout tone="violation" title="This tool can't handle that table">
        {this.state.error}
      </Callout>
    ) : (
      this.props.children
    );
  }
}

type Naming = Parameters<typeof synthesize3NF>[1];

const splitWith = (relation: Relation, split: Split, naming?: Naming) =>
  (split === "2NF" ? decompose2NF : split === "3NF" ? synthesize3NF : decomposeBCNF)(
    relation,
    naming ?? {},
  ).result.relations;

function SplitPicker({
  value,
  onChange,
  own,
}: {
  value: Split | "own";
  onChange: (v: Split | "own") => void;
  own?: boolean;
}) {
  const options: (Split | "own")[] = own ? ["2NF", "3NF", "BCNF", "own"] : ["2NF", "3NF", "BCNF"];
  const text = {
    "2NF": "2NF split",
    "3NF": "3NF synthesis",
    BCNF: "BCNF split",
    own: "Your own split",
  };
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Which split to use">
      {options.map((s) => (
        <Button
          key={s}
          aria-pressed={value === s}
          onClick={() => onChange(s)}
          className="aria-pressed:border-accent aria-pressed:bg-accent/10"
        >
          {text[s]}
        </Button>
      ))}
    </div>
  );
}

/** The chase on a decomposition from the engine, or on tables the learner types. */
function ChaseTool({ relation, naming }: { relation: Relation; naming?: Naming }) {
  const id = useId();
  const [split, setSplit] = useState<Split | "own">("3NF");
  const [own, setOwn] = useState(() =>
    relation.attrs.length > 1
      ? `${relation.attrs.slice(0, 2).join(", ")}\n${relation.attrs.slice(1).join(", ")}`
      : relation.attrs.join(", "),
  );
  const parts = useMemo(() => {
    if (split !== "own")
      return splitWith(relation, split, naming).map((r) => ({ name: r.name, attrs: r.attrs }));
    return own
      .split("\n")
      .map((l) => parseAttrs(l))
      .filter((a) => a.length)
      .map((attrs, i) => ({ name: `R${i + 1}`, attrs }));
  }, [relation, naming, split, own]);
  const covered = new Set(parts.flatMap((p) => p.attrs));
  const missing = relation.attrs.filter((a) => !covered.has(a));
  return (
    <div className="space-y-3">
      <SplitPicker value={split} onChange={setSplit} own />
      {split === "own" && (
        <>
          <label htmlFor={`${id}-parts`} className="block text-sm font-semibold">
            New tables{" "}
            <span className="font-normal text-muted">
              (one per line, columns separated by commas)
            </span>
          </label>
          <textarea
            id={`${id}-parts`}
            value={own}
            onChange={(e) => setOwn(e.target.value)}
            rows={4}
            spellCheck={false}
            className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 font-mono text-sm"
          />
        </>
      )}
      {missing.length ? (
        <Callout tone="violation" title="Every column must be in some table">
          Missing: {fmtList(missing)}.
        </Callout>
      ) : (
        <ToolBoundary key={JSON.stringify(parts)}>
          <ChaseTableau relation={relation} parts={parts} />
        </ToolBoundary>
      )}
    </div>
  );
}

/** Load the table and a decomposition into SQLite and join them back. */
function SQLTool({ relation, naming }: { relation: Relation; naming?: Naming }) {
  const [split, setSplit] = useState<Split | "own">("3NF");
  const tables = useMemo(
    () => (relation.rows ? splitWith(relation, split as Split, naming) : []),
    [relation, naming, split],
  );
  const original = useMemo(
    () => ({
      name: relation.name,
      attrs: relation.attrs,
      pk: candidateKeys(relation).result[0] ?? [],
      rows: relation.rows,
    }),
    [relation],
  );
  if (!relation.rows)
    return (
      <Callout tone="info" title="SQL needs sample rows">
        Pick one of the course tables (and keep its columns and rules) to load its rows into SQLite.
      </Callout>
    );
  return (
    <div className="space-y-3">
      <SplitPicker value={split} onChange={setSplit} />
      <SQLConsole
        key={split}
        original={original}
        tables={tables}
        label={`SQL console: ${relation.name} after the ${split} split`}
      />
    </div>
  );
}
