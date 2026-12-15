"use client";

import { Ban, Pencil, Plus, Sigma, Trash2, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { detectAnomalies } from "@/engine/anomalies";
import type { Attr, Cell, Relation, Row } from "@/engine/types";
import { fmtFD, fmtList, fmtSet } from "@/engine/util";
import { AnimatedTable } from "./AnimatedTable";
import { Tabs } from "@/components/ui/Tabs";
import { Callout } from "@/components/ui/Callout";
import { Button } from "@/components/ui/Button";
import { FDText } from "@/components/ui/Notation";

export type AnomalyTab = "insert" | "update" | "delete" | "redundancy";

export interface AnomalySimulatorProps {
  relation: Relation;
  /** A new fact to try inserting, e.g. a product with no orders. */
  insertExample?: Row;
  /** Attribute to edit in the update demo (e.g. "UnitPrice"). */
  updateAttr?: Attr;
  /** Left side of the FD to use in the delete demo (e.g. ["CustomerID"]). */
  deleteLhs?: Attr[];
  /** Which tab starts open. */
  initialTab?: AnomalyTab;
  /** Show only these tabs (lessons focus on one anomaly). */
  tabs?: AnomalyTab[];
}

const sameLhs = (a: Attr[], b?: Attr[]) =>
  !!b && a.length === b.length && a.every((x) => b.includes(x));
const isEmpty = (v: Cell | undefined) => v === null || v === undefined || String(v).trim() === "";

/**
 * Lets learners *cause* the three anomalies on sample rows (CLAUDE.md §7.8).
 * Everything it says comes from engine/detectAnomalies, so re-running it on a
 * normalized table shows the anomalies are gone.
 */
export function AnomalySimulator({
  relation,
  insertExample,
  updateAttr,
  deleteLhs,
  initialTab = "insert",
  tabs = ["insert", "update", "delete", "redundancy"],
}: AnomalySimulatorProps) {
  const rows = useMemo(() => relation.rows ?? [], [relation.rows]);
  const report = useMemo(() => detectAnomalies(relation, rows).result, [relation, rows]);
  const [tab, setTab] = useState<AnomalyTab>(initialTab);

  const labels: Record<AnomalyTab, React.ReactNode> = {
    insert: (
      <>
        <Plus className="h-4 w-4" aria-hidden /> Insert
      </>
    ),
    update: (
      <>
        <Pencil className="h-4 w-4" aria-hidden /> Update
      </>
    ),
    delete: (
      <>
        <Trash2 className="h-4 w-4" aria-hidden /> Delete
      </>
    ),
    redundancy: (
      <>
        <Sigma className="h-4 w-4" aria-hidden /> Redundancy
      </>
    ),
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
      <Tabs
        label={`Anomalies in ${relation.name}`}
        tabs={tabs.map((id) => ({ id, label: labels[id] }))}
        value={tab}
        onChange={(id) => setTab(id as AnomalyTab)}
      >
        {tab === "insert" && (
          <InsertDemo relation={relation} rows={rows} report={report} example={insertExample} />
        )}
        {tab === "update" && (
          <UpdateDemo
            key={relation.name}
            relation={relation}
            rows={rows}
            report={report}
            attr={updateAttr}
          />
        )}
        {tab === "delete" && (
          <DeleteDemo
            key={relation.name}
            relation={relation}
            rows={rows}
            report={report}
            lhs={deleteLhs}
          />
        )}
        {tab === "redundancy" && <RedundancyDemo rows={rows} report={report} />}
      </Tabs>
    </div>
  );
}

type Report = ReturnType<typeof detectAnomalies>["result"];
interface DemoProps {
  relation: Relation;
  rows: Row[];
  report: Report;
}

/* ---------------- Insert ---------------- */

function InsertDemo({ relation, rows, report, example }: DemoProps & { example?: Row }) {
  const pk = report.primaryKey;
  const anomaly =
    report.insertion.find((a) => example && a.fd.lhs.every((x) => !isEmpty(example[x]))) ??
    report.insertion[0];

  const [draft, setDraft] = useState<Row>(() => {
    const r: Row = {};
    for (const a of relation.attrs) r[a] = example?.[a] ?? null;
    return r;
  });
  const [attempt, setAttempt] = useState<null | { ok: boolean; missing: Attr[] }>(null);

  if (!anomaly) {
    return (
      <Callout tone="fixed" title="No insertion anomaly">
        Every fact in {relation.name} is about the whole key {fmtSet(pk)}, so any new fact can be
        added on its own.
      </Callout>
    );
  }

  const tryInsert = () => {
    const missing = pk.filter((a) => isEmpty(draft[a]));
    setAttempt({ ok: missing.length === 0, missing });
  };

  const inventedKey = attempt?.ok ? anomaly.missingKeyAttrs.filter((a) => !isEmpty(draft[a])) : [];

  return (
    <div className="space-y-4">
      <p className="max-w-[70ch]">
        The store wants to record a new <FDText fd={{ lhs: anomaly.fd.lhs, rhs: anomaly.fd.rhs }} />{" "}
        fact before anyone has used it. Fill in the row and try to add it.
      </p>
      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          tryInsert();
        }}
      >
        {relation.attrs.map((a) => (
          <label key={a} className="flex flex-col gap-1 text-sm">
            <span className="font-mono text-xs font-semibold">
              {a}
              {pk.includes(a) && <span className="ml-1 text-pk-text">(PK)</span>}
            </span>
            <input
              value={draft[a] === null ? "" : String(draft[a])}
              onChange={(e) => {
                setDraft({ ...draft, [a]: e.target.value === "" ? null : e.target.value });
                setAttempt(null);
              }}
              placeholder="empty"
              className="h-10 rounded-md border border-border-strong bg-surface px-2 font-mono text-sm"
            />
          </label>
        ))}
        <div className="sm:col-span-2 lg:col-span-3">
          <Button variant="primary" type="submit">
            <Plus className="h-4 w-4" aria-hidden /> Try to add this row
          </Button>
        </div>
      </form>

      {attempt && !attempt.ok && (
        <>
          <AnimatedTable
            caption="The row you tried to add"
            attrs={relation.attrs}
            rows={[draft]}
            pk={pk}
            cellTones={Object.fromEntries(
              attempt.missing.map((a) => [`0:${a}`, "violation" as const]),
            )}
          />
          <Callout tone="violation" title="Blocked: insertion anomaly" live>
            <p>
              {fmtList(attempt.missing)} {attempt.missing.length === 1 ? "is" : "are"} part of the
              primary key {fmtSet(pk)} and can&apos;t be empty — a key must identify the row.
            </p>
            <p className="mt-1">{anomaly.reason}</p>
          </Callout>
        </>
      )}
      {attempt?.ok && (
        <Callout tone="violation" title="Added — but only by inventing data" live>
          {inventedKey.length > 0 ? (
            <>
              The row went in only because you made up {fmtList(inventedKey)}. That{" "}
              {inventedKey.length === 1 ? "value describes" : "values describe"} something that
              never happened, which is a fake fact in the store&apos;s data. {anomaly.reason}
            </>
          ) : (
            <>The row was added.</>
          )}
        </Callout>
      )}
      <p className="text-sm text-muted">
        The sheet currently has {rows.length} rows. Nothing above changes them.
      </p>
    </div>
  );
}

/* ---------------- Update ---------------- */

function UpdateDemo({ relation, rows, report, attr }: DemoProps & { attr?: Attr }) {
  const anomaly =
    report.update.find((u) => attr && u.fd.rhs.includes(attr)) ??
    [...report.update].sort((a, b) => b.rows.length - a.rows.length)[0];
  const [data, setData] = useState<Row[]>(() => rows.map((r) => ({ ...r })));
  const [edited, setEdited] = useState(false);

  if (!anomaly) {
    return (
      <Callout tone="fixed" title="No update anomaly">
        No fact in {relation.name} is stored in more than one row, so every change happens in
        exactly one place.
      </Callout>
    );
  }

  const target =
    attr && anomaly.fd.rhs.includes(attr)
      ? attr
      : (anomaly.fd.rhs.find((a) => typeof rows[anomaly.rows[0]][a] === "number") ??
        anomaly.fd.rhs[0]);
  const first = anomaly.rows[0];
  const value = data[first][target];
  const disagree = anomaly.rows.filter(
    (i) => i !== first && String(data[i][target]) !== String(value),
  );

  const cellTones: Record<string, "info" | "violation" | "fixed"> = {};
  for (const i of anomaly.rows) {
    if (i === first)
      cellTones[`${i}:${target}`] =
        edited && disagree.length > 0 ? "info" : edited ? "fixed" : "info";
    else
      cellTones[`${i}:${target}`] = disagree.includes(i) ? "violation" : edited ? "fixed" : "info";
  }

  return (
    <div className="space-y-4">
      <p className="max-w-[70ch]">
        {anomaly.reason} Edit the highlighted <code className="font-mono">{target}</code> in row{" "}
        {first + 1} and watch the other copies.
      </p>
      <AnimatedTable
        caption={relation.name}
        attrs={relation.attrs}
        rows={data}
        pk={report.primaryKey}
        cellTones={cellTones}
        renderCell={(row, a, i) =>
          i === first && a === target ? (
            <input
              aria-label={`${target} of ${fmtList(anomaly.fd.lhs)} ${anomaly.determinant} in row ${i + 1}`}
              value={row[a] === null ? "" : String(row[a])}
              onChange={(e) => {
                const next = data.map((r) => ({ ...r }));
                next[i][a] = e.target.value;
                setData(next);
                setEdited(true);
              }}
              className="h-8 w-24 rounded border border-accent bg-surface px-1 font-mono"
            />
          ) : undefined
        }
      />
      {edited && disagree.length > 0 && (
        <Callout tone="violation" title="Update anomaly" live>
          {disagree.length} row{disagree.length === 1 ? " now disagrees" : "s now disagree"} about
          the {target} of {anomaly.determinant}. Which one is true? The sheet can&apos;t tell.
        </Callout>
      )}
      {edited && disagree.length === 0 && (
        <Callout tone="fixed" title="Consistent again" live>
          All {anomaly.rows.length} copies agree — but it took {anomaly.rows.length} edits to change
          one fact.
        </Callout>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            const next = data.map((r) => ({ ...r }));
            for (const i of anomaly.rows) next[i][target] = value;
            setData(next);
          }}
          disabled={disagree.length === 0}
        >
          Update all {anomaly.rows.length} copies
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setData(rows.map((r) => ({ ...r })));
            setEdited(false);
          }}
        >
          <Undo2 className="h-4 w-4" aria-hidden /> Reset
        </Button>
      </div>
    </div>
  );
}

/* ---------------- Delete ---------------- */

function DeleteDemo({ relation, rows, report, lhs }: DemoProps & { lhs?: Attr[] }) {
  const pkSet = new Set(report.primaryKey);
  const anomaly =
    report.deletion.find((d) => sameLhs(d.fd.lhs, lhs)) ??
    report.deletion.find((d) => d.fd.lhs.some((a) => !pkSet.has(a))) ??
    report.deletion[0];
  const [deleted, setDeleted] = useState(false);

  if (!anomaly) {
    return (
      <Callout tone="fixed" title="No deletion anomaly">
        Deleting any row of {relation.name} removes only that row&apos;s own fact; nothing else is
        lost.
      </Callout>
    );
  }

  const keyOf = (r: Row) => report.primaryKey.map((a) => String(r[a])).join("|");
  const shown = deleted ? rows.filter((_, i) => i !== anomaly.row) : rows;
  const lost = anomaly.fd.rhs.map((a) => `${a} = ${rows[anomaly.row][a]}`).join(", ");

  return (
    <div className="space-y-4">
      <p className="max-w-[70ch]">
        Row {anomaly.row + 1} is the only row about {fmtList(anomaly.fd.lhs)} {anomaly.determinant}.
        Suppose that order is cancelled and the row is deleted.
      </p>
      <AnimatedTable
        caption={relation.name}
        attrs={relation.attrs}
        rows={shown}
        pk={report.primaryKey}
        rowKey={keyOf}
        animateLayout
        rowTones={deleted ? {} : { [anomaly.row]: "violation" }}
      />
      {deleted ? (
        <Callout tone="violation" title="Deletion anomaly" live>
          We only wanted to remove one order, but {lost} is gone too: no other row records{" "}
          {fmtList(anomaly.fd.lhs)} {anomaly.determinant}. The store has forgotten this fact (
          {fmtFD(anomaly.fd)}).
        </Callout>
      ) : null}
      <div className="flex gap-2">
        {!deleted ? (
          <Button variant="primary" onClick={() => setDeleted(true)}>
            <Trash2 className="h-4 w-4" aria-hidden /> Delete row {anomaly.row + 1}
          </Button>
        ) : (
          <Button onClick={() => setDeleted(false)}>
            <Undo2 className="h-4 w-4" aria-hidden /> Undo
          </Button>
        )}
      </div>
    </div>
  );
}

/* ---------------- Redundancy ---------------- */

function RedundancyDemo({ rows, report }: { rows: Row[]; report: Report }) {
  if (report.totalRedundantCells === 0) {
    return (
      <Callout tone="fixed" title="No repetition">
        Every fact is stored exactly once in these {rows.length} rows.
      </Callout>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-baseline gap-3">
        <span className="text-4xl font-bold text-violation-text tabular-nums">
          {report.totalRedundantCells}
        </span>
        <span className="text-muted">
          repeated cells in {rows.length} rows — each one a copy of a fact already stored elsewhere.
        </span>
      </div>
      <ul className="space-y-2">
        {report.redundancy.map((r) => (
          <li key={fmtFD(r.fd)} className="rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FDText fd={r.fd} />
              <span className="font-semibold tabular-nums">{r.redundantCells} extra cells</span>
            </div>
            {r.repeated.length > 0 && (
              <p className="mt-1 text-sm text-muted">
                {r.repeated.map((g) => `${g.determinant} ×${g.rows.length}`).join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="flex items-start gap-2 text-sm text-muted">
        <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Normalization&apos;s goal: store
        each fact once, so this number becomes 0.
      </p>
    </div>
  );
}
