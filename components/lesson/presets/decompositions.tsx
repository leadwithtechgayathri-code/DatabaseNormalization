"use client";

/**
 * Lesson visuals for Module 9 (good decompositions). Each takes a dataset or split name,
 * so MDX carries no data or answers; every verdict comes from the engine.
 */
import { useMemo } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { ChaseTableau } from "@/components/viz/ChaseTableau";
import { ClosureStepper } from "@/components/viz/ClosureStepper";
import { SQLConsole } from "@/components/viz/SQLConsole";
import { Callout } from "@/components/ui/Callout";
import { getDataset, type DatasetName } from "@/datasets/registry";
import { splits, type SplitName } from "@/datasets/splits";
import { binaryLosslessTest, chase } from "@/engine/chase";
import { projectRows } from "@/engine/integrity";
import { candidateKeys } from "@/engine/keys";
import { isDependencyPreserving } from "@/engine/preservation";
import { projectFDs } from "@/engine/project";
import type { SQLTable } from "@/engine/sql";
import type { Relation } from "@/engine/types";
import { fmtFD, fmtList, fmtSchema } from "@/engine/util";
import { decomposedTables } from "./normalForms";

const firstKey = (rel: Relation) => candidateKeys(rel).result[0] ?? rel.attrs;

/** The tables of a named split, each with its projected rules, rows and first key. */
export function splitTables(name: SplitName): { source: Relation; tables: SQLTable[] } {
  const split = splits[name];
  const source = getDataset(split.dataset);
  const tables = split.parts.map((p) => {
    const rel: Relation = { name: p.name, attrs: p.attrs, fds: projectFDs(source.fds, p.attrs) };
    return { ...rel, pk: firstKey(rel), rows: projectRows(source.rows ?? [], p.attrs) };
  });
  return { source, tables };
}

/** Load the original and a split into SQLite and join the split back. */
export function SplitJoin({ split }: { split: SplitName }) {
  const { source, tables } = useMemo(() => splitTables(split), [split]);
  const original = useMemo(
    () => ({ name: source.name, attrs: source.attrs, pk: firstKey(source), rows: source.rows }),
    [source],
  );
  return (
    <SQLConsole
      original={original}
      tables={tables}
      label={`SQL console: ${source.name} split into ${tables.map((t) => t.name).join(", ")}`}
    />
  );
}

/** The chase (lossless-join test) on a named split. */
export function SplitChase({ split }: { split: SplitName }) {
  const s = splits[split];
  const rel = getDataset(s.dataset);
  return (
    <ChaseTableau
      relation={rel}
      parts={s.parts}
      label={`Lossless-join test: ${rel.name} into ${s.parts.map((p) => p.name).join(", ")}`}
    />
  );
}

/** The two-table rule: do the shared columns decide one whole side? */
export function BinaryRule({ split }: { split: SplitName }) {
  const s = splits[split];
  const rel = getDataset(s.dataset);
  const [a, b] = s.parts;
  const r = useMemo(() => binaryLosslessTest(rel, a.attrs, b.attrs), [rel, a, b]);
  const decided = r.decides === "first" ? a : r.decides === "second" ? b : null;
  return (
    <div className="space-y-3">
      <ul className="space-y-1 font-mono text-sm">
        <li>{fmtSchema(a.name, a.attrs)}</li>
        <li>{fmtSchema(b.name, b.attrs)}</li>
      </ul>
      <p className="text-sm">
        Shared columns: <span className="font-mono">{`{${fmtList(r.common)}}`}</span>. Work out what
        they decide:
      </p>
      <ClosureStepper attrs={rel.attrs} fds={rel.fds} initial={r.common} />
      {r.lossless ? (
        <Callout tone="fixed" title="Lossless ✓">
          {`{${fmtList(r.common)}}⁺`} contains every column of {decided!.name}, so each row of the
          other table matches exactly one row of {decided!.name}. The join can&apos;t invent rows.
        </Callout>
      ) : (
        <Callout tone="violation" title="Lossy ✗">
          {`{${fmtList(r.common)}}⁺ = {${fmtList(r.closure)}}`} covers neither table. A shared value
          can match several rows on both sides, and the join pairs them all up.
        </Callout>
      )}
    </div>
  );
}

/** 3NF synthesis vs BCNF on one table: is each lossless, and does each keep every rule? */
export function PreservationCompare({ dataset }: { dataset: DatasetName }) {
  const rel = getDataset(dataset);
  const designs = useMemo(
    () =>
      (["3NF", "BCNF"] as const).map((target) => {
        const tables = decomposedTables(dataset, target);
        const parts = tables.map((t) => t.attrs);
        return {
          target,
          tables,
          lossless: chase(rel, parts).result.lossless,
          lost: isDependencyPreserving(rel, parts).result.lost,
        };
      }),
    [dataset, rel],
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {designs.map((d) => (
        <section
          key={d.target}
          aria-label={`${d.target} design`}
          className="space-y-2 rounded-xl border border-border bg-surface p-4 shadow-sm"
        >
          <h3 className="font-semibold">
            {d.target === "3NF" ? "3NF synthesis" : "BCNF decomposition"}
          </h3>
          <ul className="space-y-1 font-mono text-xs">
            {d.tables.map((t) => (
              <li key={t.name}>{fmtSchema(t.name, t.attrs)}</li>
            ))}
          </ul>
          {d.lossless ? (
            <p className="flex items-center gap-1 text-sm text-fixed-text">
              <CircleCheck className="h-4 w-4" aria-hidden /> Lossless
            </p>
          ) : (
            <p className="flex items-center gap-1 text-sm text-violation-text">
              <TriangleAlert className="h-4 w-4" aria-hidden /> Lossy
            </p>
          )}
          {d.lost.length === 0 ? (
            <p className="flex items-center gap-1 text-sm text-fixed-text">
              <CircleCheck className="h-4 w-4" aria-hidden /> Every rule preserved
            </p>
          ) : (
            <p className="flex items-start gap-1 text-sm text-violation-text">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                Lost: <span className="font-mono">{d.lost.map(fmtFD).join("; ")}</span>
              </span>
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
