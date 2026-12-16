"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Database, Hash, Play, RotateCcw, Table2, Workflow } from "lucide-react";
import type { Database as SqlDatabase, QueryExecResult } from "sql.js";
import { rebuildSQL, rowCountsSQL, schemaSQL, spuriousRowsSQL, type SQLTable } from "@/engine/sql";
import type { Attr, Row } from "@/engine/types";
import { AnimatedTable } from "./AnimatedTable";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";

export interface ReadyQuery {
  /** Button text. */
  label: string;
  sql: string;
}

export interface SQLConsoleProps {
  /** The table before decomposition (with rows). Leave out for a plain console. */
  original?: SQLTable;
  /** The tables loaded into the database (after decomposition, or any schema). */
  tables: SQLTable[];
  /** Sort order for the rebuilt rows (default: the original's key, else its columns). */
  orderBy?: Attr[];
  /** Extra SQL run once after the tables are created (indexes, triggers, views). */
  setupSQL?: string;
  /** Buttons that run a ready-made query. */
  queries?: ReadyQuery[];
  /** Text the SQL box starts with. */
  initialQuery?: string;
  /** Name for screen readers. */
  label?: string;
}

type Output =
  | { kind: "sql"; title: string; text: string }
  | { kind: "result"; title: string; sql: string; results: QueryExecResult[]; note?: Note }
  | { kind: "error"; sql: string; message: string };

type Note = { tone: "fixed" | "violation" | "info"; title: string; text: string };

let sqlJs: Promise<import("sql.js").SqlJsStatic> | null = null;
/** Load sql.js once, on first use; the WebAssembly file is served from /sql/. */
function loadSqlJs() {
  sqlJs ??= import("sql.js").then((m) =>
    m.default({ locateFile: (file: string) => `/sql/${file}` }),
  );
  return sqlJs;
}

/** Plain-English help for SQLite's common key errors. */
function hint(message: string): string | null {
  if (/FOREIGN KEY constraint failed/i.test(message))
    return "A foreign key points at a row that doesn't exist (or a row others still point at was deleted). Referential integrity stops it.";
  if (/UNIQUE constraint failed|PRIMARY KEY/i.test(message))
    return "A row with this primary key already exists. Each key value can appear only once.";
  if (/NOT NULL constraint failed/i.test(message)) return "A primary key column can't be empty.";
  if (/no such table/i.test(message)) return "Check the table name, or press Reset database.";
  return null;
}

/** A fresh SQLite database holding the given tables, with foreign keys enforced. */
async function createDatabase(tables: SQLTable[], setupSQL?: string): Promise<SqlDatabase> {
  const SQL = await loadSqlJs();
  const d = new SQL.Database();
  d.run("PRAGMA foreign_keys = ON;");
  d.run(schemaSQL(tables));
  if (setupSQL) d.run(setupSQL);
  return d;
}

const toRows = (r: QueryExecResult): Row[] =>
  r.values.map((v) => Object.fromEntries(r.columns.map((c, i) => [c, v[i] as Row[string]])));

/**
 * In-browser SQL console (CLAUDE.md §7.10). Loads the before/after schemas into SQLite
 * (sql.js, lazy-loaded) and shows that joining the new tables rebuilds the original —
 * or, for a lossy split, which rows the join invents.
 */
export function SQLConsole({
  original: given,
  tables,
  orderBy,
  setupSQL,
  queries = [],
  initialQuery,
  label,
}: SQLConsoleProps) {
  // If a new table kept the original's name, store the original as <Name>Before.
  const original = useMemo(
    () =>
      !given
        ? null
        : tables.some((t) => t.name === given.name)
          ? { ...given, name: `${given.name}Before` }
          : given,
    [given, tables],
  );
  const id = useId();
  const db = useRef<SqlDatabase | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [loadError, setLoadError] = useState("");
  const [output, setOutput] = useState<Output | null>(null);
  const all = useMemo(() => (original ? [original, ...tables] : tables), [original, tables]);
  const rebuild = useMemo(
    () =>
      original
        ? rebuildSQL(
            tables,
            original.attrs,
            orderBy ?? (original.pk?.length ? original.pk : original.attrs),
          )
        : "",
    [tables, original, orderBy],
  );
  const [query, setQuery] = useState(initialQuery ?? rebuild);

  // Bumped by "Reset database" to build a fresh copy.
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    let live = true;
    createDatabase(all, setupSQL).then(
      (d) => {
        if (!live) return d.close();
        db.current = d;
        setStatus("ready");
      },
      (e: Error) => {
        if (!live) return;
        setLoadError(e.message);
        setStatus("failed");
      },
    );
    return () => {
      live = false;
      db.current?.close();
      db.current = null;
    };
  }, [all, setupSQL, generation]);

  const exec = (sql: string): QueryExecResult[] => {
    if (!db.current) throw new Error("The database is still loading. Try again in a moment.");
    return db.current.exec(sql);
  };

  const run = (sql: string, title = "Your query") => {
    try {
      setOutput({ kind: "result", title, sql, results: exec(sql) });
    } catch (e) {
      setOutput({ kind: "error", sql, message: (e as Error).message });
    }
  };

  const runRebuild = () => {
    if (!original) return;
    try {
      const results = exec(rebuild);
      const joined = results[0]?.values.length ?? 0;
      const before = exec(`SELECT COUNT(*) FROM "${original.name.replace(/"/g, '""')}"`)[0]
        .values[0][0] as number;
      const extra = exec(spuriousRowsSQL(tables, original.attrs, original.name))[0];
      const fake = extra?.values.length ?? 0;
      const note: Note =
        fake === 0 && joined === before
          ? {
              tone: "fixed",
              title: "Lossless ✓",
              text: `The join gives ${joined} rows and ${original.name} has ${before}: exactly the same rows, nothing lost, nothing invented.`,
            }
          : {
              tone: "violation",
              title: `${fake} invented row${fake === 1 ? "" : "s"}`,
              text: `The join gives ${joined} rows but ${original.name} has only ${before}. The highlighted rows were never in the original — joining on columns that aren't keys pairs up rows that don't belong together.`,
            };
      setOutput({
        kind: "result",
        title: "Join to rebuild the original",
        sql: rebuild,
        results,
        note,
      });
    } catch (e) {
      setOutput({ kind: "error", sql: rebuild, message: (e as Error).message });
    }
  };

  const runCounts = () => {
    const sql = `${rowCountsSQL(all).slice(0, -1)}\nUNION ALL\nSELECT 'Rebuilt by the join', COUNT(*) FROM (${rebuild.slice(0, -1)});`;
    run(sql, "Row counts");
  };

  // Rows of the rebuilt result that the original doesn't have, for highlighting.
  const originalKeys = useMemo(
    () =>
      new Set(
        (original?.rows ?? []).map((r) => original!.attrs.map((a) => String(r[a])).join("\u0000")),
      ),
    [original],
  );

  return (
    <section
      aria-label={label ?? "SQL console"}
      className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
        <Database className="h-4 w-4 text-accent" aria-hidden />
        {status === "loading" && <span>Loading SQLite in your browser…</span>}
        {status === "ready" && (
          <span>
            SQLite is ready with {all.length} tables: {all.map((t) => t.name).join(", ")}. Nothing
            leaves your browser.
          </span>
        )}
        {status === "failed" && (
          <span className="text-violation-text">Couldn&apos;t start SQLite: {loadError}</span>
        )}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Ready-made queries">
        <Button
          disabled={status !== "ready"}
          onClick={() =>
            setOutput({
              kind: "sql",
              title: "CREATE TABLE statements",
              text: schemaSQL(all, { withRows: false }),
            })
          }
        >
          <Table2 className="h-4 w-4" aria-hidden /> Show CREATE TABLE
        </Button>
        {original && (
          <>
            <Button variant="primary" disabled={status !== "ready"} onClick={runRebuild}>
              <Workflow className="h-4 w-4" aria-hidden /> Run join to rebuild original
            </Button>
            <Button disabled={status !== "ready"} onClick={runCounts}>
              <Hash className="h-4 w-4" aria-hidden /> Compare row counts
            </Button>
          </>
        )}
        {queries.map((q) => (
          <Button key={q.label} disabled={status !== "ready"} onClick={() => run(q.sql, q.label)}>
            <Play className="h-4 w-4" aria-hidden /> {q.label}
          </Button>
        ))}
        <Button
          variant="ghost"
          disabled={status === "loading"}
          onClick={() => {
            setStatus("loading");
            setOutput(null);
            setGeneration((g) => g + 1);
          }}
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> Reset database
        </Button>
      </div>

      <div className="space-y-2">
        <label htmlFor={`${id}-sql`} className="block text-sm font-semibold">
          Or write your own SQL{" "}
          <span className="font-normal text-muted">(Ctrl + Enter to run)</span>
        </label>
        <textarea
          id={`${id}-sql`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && status === "ready") {
              e.preventDefault();
              run(query);
            }
          }}
          rows={5}
          spellCheck={false}
          className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 font-mono text-sm"
        />
        <Button disabled={status !== "ready"} onClick={() => run(query)}>
          <Play className="h-4 w-4" aria-hidden /> Run
        </Button>
      </div>

      <div aria-live="polite" className="space-y-3">
        {output?.kind === "sql" && (
          <div>
            <h3 className="mb-1 text-sm font-semibold">{output.title}</h3>
            <pre
              tabIndex={0}
              role="region"
              aria-label={output.title}
              className="max-h-96 overflow-auto rounded-md border border-border bg-surface-2 p-3 font-mono text-xs"
            >
              {output.text}
            </pre>
          </div>
        )}
        {output?.kind === "error" && (
          <Callout tone="violation" title="SQLite says">
            {output.message}
            {hint(output.message) && <p className="mt-1">{hint(output.message)}</p>}
          </Callout>
        )}
        {output?.kind === "result" && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">{output.title}</h3>
            <pre
              tabIndex={0}
              role="region"
              aria-label={`SQL for ${output.title}`}
              className="overflow-auto rounded-md border border-border bg-surface-2 p-3 font-mono text-xs"
            >
              {output.sql}
            </pre>
            {output.note && (
              <Callout tone={output.note.tone} title={output.note.title}>
                {output.note.text}
              </Callout>
            )}
            {output.results.length === 0 && (
              <p className="text-sm text-muted">Done. The statement returned no rows.</p>
            )}
            {output.results.map((r, i) => {
              const rows = toRows(r);
              const sameCols =
                !!original &&
                r.columns.length === original.attrs.length &&
                r.columns.every((c, j) => c === original.attrs[j]);
              const fake = sameCols
                ? Object.fromEntries(
                    rows.flatMap((row, n) =>
                      originalKeys.has(original!.attrs.map((a) => String(row[a])).join("\u0000"))
                        ? []
                        : [[n, "violation" as const]],
                    ),
                  )
                : {};
              return (
                <AnimatedTable
                  key={i}
                  caption={`Result (${rows.length} row${rows.length === 1 ? "" : "s"})`}
                  label={`Query result ${i + 1}`}
                  attrs={r.columns}
                  rows={rows}
                  rowTones={fake}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
