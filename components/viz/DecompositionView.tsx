"use client";

import { useId, useMemo } from "react";
import { LayoutGroup } from "framer-motion";
import { ArrowRight, CircleCheck, Link2, TriangleAlert } from "lucide-react";
import { chase } from "@/engine/chase";
import {
  inferForeignKeys,
  type Decomposition,
  type DecompositionSnapshot,
  type SchemaRelation,
} from "@/engine/decompose";
import { projectRows } from "@/engine/integrity";
import type { Attr, Relation, Step, Tone, Traced } from "@/engine/types";
import { fmtFD, fmtList } from "@/engine/util";
import { StepPlayer } from "./StepPlayer";
import { AnimatedTable } from "./AnimatedTable";
import { toneMeta } from "@/components/ui/ToneBadge";

export interface DecompositionViewProps {
  /** The original table (its rows are projected into each new table). */
  source: Relation;
  /** A trace from decompose2NF, synthesize3NF or decomposeBCNF. */
  trace: Traced<Decomposition>;
  /** Accessible name, e.g. "Splitting the orders sheet into 2NF". */
  label: string;
  /** Show sample rows in each table (default true). */
  showRows?: boolean;
}

type SnapTable = DecompositionSnapshot["relations"][number];

/** Foreign keys for an intermediate snapshot (same rule as the engine uses at the end). */
function snapshotFks(tables: SnapTable[]) {
  const asSchema = tables.map((t): SchemaRelation => ({ ...t, fds: [], keys: [t.pk], fks: [] }));
  return new Map(inferForeignKeys(asSchema).map((t) => [t.name, t.fks]));
}

/**
 * Plays a decomposition (CLAUDE.md §7.7): the original table splits into new tables,
 * columns that move slide into their new table, foreign keys are badged and listed,
 * and the last step shows whether the split is lossless and which rules were lost.
 */
export function DecompositionView({
  source,
  trace,
  label,
  showRows = true,
}: DecompositionViewProps) {
  const layoutId = useId();
  const { relations, lost } = trace.result;
  const lossless = useMemo(
    () =>
      chase(
        source,
        relations.map((r) => ({ name: r.name, attrs: r.attrs })),
      ).result.lossless,
    [source, relations],
  );
  const last = trace.steps.length - 1;

  const render = (step: Step, index: number) => {
    const snap = step.snapshot as DecompositionSnapshot | undefined;
    const tables: SnapTable[] = snap?.relations ?? [
      { name: source.name, attrs: source.attrs, pk: [] },
    ];
    const fks = snapshotFks(tables);
    const focus = new Set(step.highlight?.relations ?? []);
    const tone: Tone = step.highlight?.tone ?? "info";
    const hlAttrs = new Set(step.highlight?.attrs ?? []);
    // A column that sits in exactly one table may slide between tables; shared ones fade.
    const count = new Map<Attr, number>();
    tables.forEach((t) => t.attrs.forEach((a) => count.set(a, (count.get(a) ?? 0) + 1)));
    const links = tables.flatMap((t) =>
      (fks.get(t.name) ?? []).map((f) => ({ from: t.name, ...f })),
    );

    return (
      <div className="space-y-4">
        <LayoutGroup id={layoutId}>
          <div className={`grid gap-4 ${tables.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {tables.map((t) => {
              const rows = showRows && source.rows ? projectRows(source.rows, t.attrs) : [];
              const isFocus = focus.has(t.name);
              const tableFks = (fks.get(t.name) ?? []).flatMap((f) => f.attrs);
              return (
                <div
                  key={t.name}
                  className={`min-w-0 rounded-xl border-2 p-3 transition-colors ${
                    isFocus
                      ? `${toneMeta[tone].border} ${toneMeta[tone].bg}`
                      : "border-border bg-surface"
                  }`}
                >
                  <AnimatedTable
                    caption={
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span>{t.name}</span>
                        <span className="text-xs font-normal text-muted">
                          {showRows && source.rows
                            ? `${rows.length} rows`
                            : `${t.attrs.length} columns`}
                        </span>
                      </span>
                    }
                    label={`${t.name}${isFocus ? " (highlighted in this step)" : ""}`}
                    attrs={t.attrs}
                    rows={rows}
                    pk={t.pk}
                    fks={tableFks}
                    attrTones={
                      isFocus
                        ? Object.fromEntries(
                            t.attrs.filter((a) => hlAttrs.has(a)).map((a) => [a, tone]),
                          )
                        : {}
                    }
                    layoutPrefix={layoutId}
                    layoutAttrs={t.attrs.filter((a) => count.get(a) === 1)}
                    rowKey={(r) => t.attrs.map((a) => String(r[a])).join("|")}
                  />
                </div>
              );
            })}
          </div>
        </LayoutGroup>

        {links.length > 0 && (
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-sm font-semibold">Links between tables</p>
            <ul className="mt-2 space-y-1 text-sm">
              {links.map((l) => (
                <li
                  key={`${l.from}-${l.references}`}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <Link2 className="h-4 w-4 text-fk-text" aria-hidden />
                  <span className="sr-only">Foreign key: </span>
                  <code className="font-mono">
                    {l.from}.{fmtList(l.attrs)}
                  </code>
                  <ArrowRight className="h-4 w-4 text-muted" aria-hidden />
                  <span className="sr-only">points to</span>
                  <code className="font-mono">{l.references}</code>
                </li>
              ))}
            </ul>
          </div>
        )}

        {index === last && (
          <div role="group" className="flex flex-wrap gap-2" aria-label="Result checks">
            <Badge ok={lossless} yes="Lossless" no="Lossy — joining creates fake rows" />
            <Badge
              ok={lost.length === 0}
              yes="Dependencies preserved"
              no={`Dependencies not preserved (lost: ${lost.map(fmtFD).join("; ")})`}
            />
          </div>
        )}
      </div>
    );
  };

  return <StepPlayer label={label} steps={trace.steps} render={render} />;
}

function Badge({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  const t = toneMeta[ok ? "fixed" : "violation"];
  const Icon = ok ? CircleCheck : TriangleAlert;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${t.border} ${t.bg} ${t.text}`}
    >
      <Icon className="h-4 w-4" aria-hidden />
      {ok ? `${yes} ✓` : no}
    </span>
  );
}
