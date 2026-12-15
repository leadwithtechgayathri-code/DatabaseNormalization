/**
 * Bringing a table to 1NF (CLAUDE.md §5.2, to1NF): lists in a cell and numbered
 * column families (Phone1, Phone2) become rows. Two strategies:
 * - "flatten": one table, one row per list item (how the orders sheet became one row per product);
 * - "separate": each multi-valued column moves to its own table next to the key
 *   (the proper fix when a table has several independent lists, e.g. phones and addresses).
 */
import { candidateKeys } from "./keys";
import { check1NF, listParts } from "./normalForms";
import type { ForeignKey } from "./decompose";
import {
  EngineValidationError,
  type Attr,
  type Cell,
  type FD,
  type Relation,
  type Row,
  type Traced,
} from "./types";
import { fmtList, fmtSet, stepper, validateRelation } from "./util";

export interface To1NFOptions {
  mode?: "flatten" | "separate";
  /** Turn one list item into columns, e.g. "P1 Pen ×2" → { ProductID: "P1", ProductName: "Pen", Qty: 2 }. */
  expand?: Record<Attr, (item: string) => Row>;
  /** Column name for the items of a list column or repeating group (default: Addresses → Address, Phone1.. → Phone). */
  valueNames?: Record<string, Attr>;
  /** "separate" only: table names by list column or group stem (default: <table><Value>s). */
  names?: Record<string, string>;
  /** Key of the original table, kept with each separated list (default: its first candidate key). */
  key?: Attr[];
  /** Dependencies of the result, when known (the new columns usually need new rules). */
  fds?: FD[];
}

export interface OneNFRelation extends Relation {
  pk: Attr[];
  fks: ForeignKey[];
  rows: Row[];
}

export interface To1NFSnapshot {
  relations: { name: string; attrs: Attr[]; rows: Row[] }[];
  /** Index of the original row this step handled, if any. */
  sourceRow?: number;
}

/** Addresses → Address, Phones → Phone, Products → Product. */
export function singular(attr: Attr): Attr {
  if (/sses$/.test(attr)) return attr.slice(0, -2);
  if (/ies$/.test(attr)) return `${attr.slice(0, -3)}y`;
  if (/s$/.test(attr)) return attr.slice(0, -1);
  return attr;
}

const plural = (w: string) => (/(s|x|sh|ch)$/.test(w) ? `${w}es` : `${w}s`);

interface Source {
  /** Original columns this source replaces. */
  from: Attr[];
  /** Name used in messages and options: the list column or the group stem. */
  label: string;
  /** Columns it produces. */
  cols: Attr[];
  /** Items of one row, each as the new columns. */
  items: (row: Row) => Row[];
}

const isEmpty = (v: Cell | undefined) => v === null || v === undefined || v === "";

export function to1NF(
  rel: Relation,
  opts: To1NFOptions = {},
): Traced<{ relations: OneNFRelation[] }> {
  validateRelation(rel);
  const rows = rel.rows ?? [];
  const mode = opts.mode ?? "flatten";
  const { steps, push } = stepper("1nf");
  const report = check1NF(rows, rel.attrs);

  // ---- Find the multi-valued sources: list columns, then repeating groups.
  const listAttrs = rel.attrs.filter((a) => report.nonAtomic.some((c) => c.attr === a));
  const sources: Source[] = [];
  for (const a of listAttrs) {
    const expand = opts.expand?.[a];
    const valueCol = opts.valueNames?.[a] ?? singular(a);
    const sample = expand
      ? Object.keys(expand(listParts(rows.find((r) => listParts(r[a]))![a])![0]))
      : [valueCol];
    sources.push({
      from: [a],
      label: a,
      cols: sample,
      items: (row) => {
        const v = row[a];
        if (isEmpty(v)) return [];
        const parts = listParts(v) ?? [String(v)];
        return parts.map((p) => (expand ? expand(p) : { [valueCol]: p }));
      },
    });
  }
  for (const g of report.repeatingGroups) {
    const valueCol = opts.valueNames?.[g.stem] ?? g.stem;
    sources.push({
      from: g.attrs,
      label: g.stem,
      cols: [valueCol],
      items: (row) => g.attrs.filter((a) => !isEmpty(row[a])).map((a) => ({ [valueCol]: row[a] })),
    });
  }

  // Handle the sources in column order.
  sources.sort((a, b) => rel.attrs.indexOf(a.from[0]) - rel.attrs.indexOf(b.from[0]));

  if (!sources.length) {
    push({
      kind: "info",
      title: "Already in 1NF",
      reason:
        "Every cell holds a single value and there are no numbered column families, so nothing changes.",
      highlight: { relations: [rel.name], tone: "fixed" },
      snapshot: { relations: [{ name: rel.name, attrs: rel.attrs, rows }] } satisfies To1NFSnapshot,
    });
    const pk = rel.fds.length ? (candidateKeys(rel).result[0] ?? []) : [];
    return { result: { relations: [{ ...rel, rows, pk, fks: [] }] }, steps };
  }

  push({
    kind: "violation",
    title: "Find the cells that hold more than one value",
    reason: [
      listAttrs.length
        ? `${fmtList(listAttrs)} hold${listAttrs.length === 1 ? "s" : ""} lists in ${new Set(report.nonAtomic.map((c) => c.row)).size} row(s).`
        : "",
      report.repeatingGroups.length
        ? `${report.repeatingGroups.map((g) => fmtList(g.attrs)).join("; ")} ${report.repeatingGroups.length === 1 ? "is a repeating group" : "are repeating groups"}: one kind of fact spread over numbered columns.`
        : "",
    ]
      .filter(Boolean)
      .join(" "),
    highlight: {
      attrs: sources.flatMap((s) => s.from),
      rows: [...new Set(report.nonAtomic.map((c) => c.row))],
      tone: "violation",
    },
    snapshot: { relations: [{ name: rel.name, attrs: rel.attrs, rows }] } satisfies To1NFSnapshot,
  });

  const replaced = new Set(sources.flatMap((s) => s.from));
  // Column order: each source's new columns take the place of its first original column.
  const flatAttrs = rel.attrs.flatMap((a) => {
    const s = sources.find((x) => x.from[0] === a);
    if (s) return s.cols;
    return replaced.has(a) ? [] : [a];
  });

  if (mode === "flatten") {
    const out: Row[] = [];
    rows.forEach((row, i) => {
      const base: Row = Object.fromEntries(
        rel.attrs.filter((a) => !replaced.has(a)).map((a) => [a, row[a]]),
      );
      // One combination per item of every source (cartesian product when several lists).
      let combos: Row[] = [{}];
      for (const s of sources) {
        const items = s.items(row);
        const choices = items.length ? items : [Object.fromEntries(s.cols.map((c) => [c, null]))];
        combos = combos.flatMap((c) => choices.map((it) => ({ ...c, ...it })));
      }
      const made = combos.map((c) =>
        Object.fromEntries(flatAttrs.map((a) => [a, (a in c ? c[a] : base[a]) ?? null])),
      );
      out.push(...made);
      const label = rel.attrs.find((a) => !replaced.has(a));
      push({
        kind: made.length > 1 ? "split" : "no-change",
        title:
          made.length > 1
            ? `Row ${i + 1}${label ? ` (${row[label]})` : ""} becomes ${made.length} rows`
            : `Row ${i + 1}${label ? ` (${row[label]})` : ""} stays one row`,
        reason:
          made.length > 1
            ? `It held ${made.length} values in ${fmtList(sources.map((s) => s.label))}. Each gets its own row; the other columns are copied onto every new row.`
            : "It has only one value, so it just moves into the new columns.",
        highlight: {
          rows: [i],
          attrs: sources.flatMap((s) => s.cols),
          tone: made.length > 1 ? "info" : "fixed",
        },
        snapshot: {
          relations: [{ name: rel.name, attrs: flatAttrs, rows: [...out] }],
          sourceRow: i,
        } satisfies To1NFSnapshot,
      });
    });
    if (sources.length > 1)
      push({
        kind: "info",
        title: "Watch out: independent lists multiply",
        reason:
          `${fmtList(sources.map((s) => s.label))} are separate lists, so flattening pairs every item of one with every item of the other. ` +
          `That repeats facts; the "separate" fix gives each list its own table instead.`,
        highlight: { attrs: sources.flatMap((s) => s.cols), tone: "partial" },
      });

    const fds =
      opts.fds ?? rel.fds.filter((f) => [...f.lhs, ...f.rhs].every((a) => flatAttrs.includes(a)));
    const result = { name: rel.name, attrs: flatAttrs, fds, rows: out };
    const pk = fds.length ? (candidateKeys(result).result[0] ?? []) : [];
    push({
      kind: "info",
      title: "Every cell now holds one value",
      reason:
        `${rows.length} rows became ${out.length}. ${pk.length ? `With the store's rules the key is now ${fmtSet(pk)}.` : ""}`.trim(),
      highlight: { relations: [rel.name], tone: "fixed" },
      snapshot: {
        relations: [{ name: rel.name, attrs: flatAttrs, rows: out }],
      } satisfies To1NFSnapshot,
    });
    return { result: { relations: [{ ...result, pk, fks: [] }] }, steps };
  }

  // ---- separate
  const key = opts.key ?? (rel.fds.length ? candidateKeys(rel).result[0] : undefined);
  if (!key?.length)
    throw new EngineValidationError(
      `To move lists into their own tables, ${rel.name} needs a key. Give its dependencies or a key.`,
    );
  if (key.some((a) => replaced.has(a)))
    throw new EngineValidationError(
      `The key ${fmtSet(key)} can't be one of the multi-valued columns.`,
    );

  const baseAttrs = rel.attrs.filter((a) => !replaced.has(a));
  const baseRows = rows.map((r) => Object.fromEntries(baseAttrs.map((a) => [a, r[a]])));
  const relations: OneNFRelation[] = [];
  const snapRels: To1NFSnapshot["relations"] = [];

  for (const s of sources) {
    const name =
      opts.names?.[s.label] ??
      plural(`${singular(rel.name)}${s.cols.length === 1 ? s.cols[0] : singular(s.label)}`);
    const attrs = [...key, ...s.cols];
    const tRows = rows.flatMap((r) =>
      s
        .items(r)
        .map((it) =>
          Object.fromEntries(attrs.map((a) => [a, (key.includes(a) ? r[a] : it[a]) ?? null])),
        ),
    );
    relations.push({
      name,
      attrs,
      fds: [],
      rows: tRows,
      pk: attrs,
      fks: [{ attrs: [...key], references: rel.name }],
    });
    snapRels.push({ name, attrs, rows: tRows });
    push({
      kind: "create-relation",
      title: `Move ${s.label} into ${name}`,
      reason:
        `${name}(${fmtList(attrs)}) gets one row per ${s.cols.length === 1 ? s.cols[0] : "item"}: ${tRows.length} rows. ` +
        `${fmtList(key)} says whose value it is and points back to ${rel.name}. ` +
        "Adding another value is now a new row, not a new column.",
      highlight: { relations: [name], attrs: s.cols, tone: "fixed" },
      snapshot: {
        relations: [{ name: rel.name, attrs: baseAttrs, rows: baseRows }, ...snapRels],
      } satisfies To1NFSnapshot,
    });
  }

  const baseFds = rel.fds
    .map((f) => ({ lhs: f.lhs, rhs: f.rhs.filter((a) => baseAttrs.includes(a)) }))
    .filter((f) => f.rhs.length && f.lhs.every((a) => baseAttrs.includes(a)));
  relations.unshift({
    name: rel.name,
    attrs: baseAttrs,
    fds: baseFds,
    rows: baseRows,
    pk: [...key],
    fks: [],
  });
  push({
    kind: "info",
    title: "Every cell now holds one value",
    reason: `${rel.name} keeps the single-valued columns (${fmtList(baseAttrs)}); each list now lives in its own table.`,
    highlight: { relations: relations.map((r) => r.name), tone: "fixed" },
    snapshot: {
      relations: [{ name: rel.name, attrs: baseAttrs, rows: baseRows }, ...snapRels],
    } satisfies To1NFSnapshot,
  });
  return { result: { relations }, steps };
}
