/**
 * Beyond BCNF (CLAUDE.md §5.2, Module 10): multivalued dependencies and 4NF,
 * join dependencies and 5NF. Uses the dependencies declared on the relation
 * (`mvds`, `jds`) — like FDs, these are business rules; data can only disprove them.
 */
import { closureSet } from "./closure";
import {
  buildRelation,
  defaultTableName,
  finish,
  type DraftTable,
  snap,
  uniqueName,
  type Decomposition,
  type NamingOptions,
} from "./decompose";
import { naturalJoin, projectRows } from "./integrity";
import { candidateKeys } from "./keys";
import { checkNF, type NormalForm } from "./normalForms";
import { projectFDs } from "./project";
import type { Attr, FD, JoinDependency, MVD, Relation, Row, Step, Traced } from "./types";
import {
  fmtFD,
  fmtJD,
  fmtList,
  fmtMVD,
  fmtSchema,
  fmtSet,
  inOrder,
  stepper,
  validateRelation,
} from "./util";

/* ------------------------------------------------------------------ */
/* Multivalued dependencies                                             */
/* ------------------------------------------------------------------ */

/** X →→ Y is trivial in a table with columns `attrs` when Y ⊆ X or X ∪ Y is every column. */
export function isTrivialMVD(mvd: MVD, attrs: Attr[]): boolean {
  const rest = mvd.rhs.filter((a) => !mvd.lhs.includes(a));
  return rest.length === 0 || attrs.every((a) => mvd.lhs.includes(a) || mvd.rhs.includes(a));
}

/**
 * X →→ Y restricted to a sub-table: if X →→ Y holds on R and X ⊆ S, then X →→ (Y ∩ S) holds
 * on the projection onto S. Returns null when X isn't inside S or the result is trivial.
 */
export function restrictMVD(mvd: MVD, attrs: Attr[]): MVD | null {
  if (!mvd.lhs.every((a) => attrs.includes(a))) return null;
  const rhs = attrs.filter((a) => mvd.rhs.includes(a) && !mvd.lhs.includes(a));
  const r = { lhs: inOrder(mvd.lhs, attrs), rhs };
  return isTrivialMVD(r, attrs) ? null : r;
}

export interface MVDDataCheck {
  /** True when no pair of rows is missing its "swapped" partner. */
  consistent: boolean;
  /** Two rows that agree on X … */
  counterExample?: [number, number];
  /** … and the row that X →→ Y says must also exist, but doesn't. */
  missingRow?: Row;
  reason: string;
}

const show = (r: Row, attrs: Attr[]) => attrs.map((a) => String(r[a] ?? "∅")).join(", ");

/**
 * Tests X →→ Y against sample rows: for any two rows with the same X, the row taking
 * Y from the first and everything else from the second must also be present.
 */
export function checkMVDOnRows(mvd: MVD, rows: Row[], attrs: Attr[]): MVDDataCheck {
  const X = mvd.lhs;
  const Y = mvd.rhs.filter((a) => !X.includes(a));
  const Z = attrs.filter((a) => !X.includes(a) && !Y.includes(a));
  const key = (r: Row) => attrs.map((a) => String(r[a])).join("\u0000");
  const present = new Set(rows.map(key));
  for (let i = 0; i < rows.length; i++)
    for (let j = 0; j < rows.length; j++) {
      if (i === j || !X.every((a) => rows[i][a] === rows[j][a])) continue;
      const want: Row = Object.fromEntries(
        attrs.map((a) => [a, Z.includes(a) ? rows[j][a] : rows[i][a]]),
      );
      if (!present.has(key(want)))
        return {
          consistent: false,
          counterExample: [i, j],
          missingRow: want,
          reason:
            `Rows ${i + 1} and ${j + 1} share ${fmtList(X)} = ${show(rows[i], X)}, so ${fmtMVD(mvd)} needs the row ` +
            `(${show(want, attrs)}) too — the ${fmtList(Y)} of one paired with the ${fmtList(Z)} of the other. It's missing.`,
        };
    }
  return {
    consistent: true,
    reason: `Every pair of rows with the same ${fmtList(X)} also appears "swapped", so the data is consistent with ${fmtMVD(mvd)}. (Data can't prove the rule — it comes from the business.)`,
  };
}

/* ------------------------------------------------------------------ */
/* 4NF                                                                  */
/* ------------------------------------------------------------------ */

export interface FourNFViolation {
  kind: "mvd" | "fd";
  mvd?: MVD;
  fd?: FD;
  reason: string;
}

export interface FourNFReport {
  inFourNF: boolean;
  keys: Attr[][];
  violations: FourNFViolation[];
}

const isSuperkeyOf = (X: Attr[], attrs: Attr[], fds: FD[]) => {
  const plus = closureSet(X, fds);
  return attrs.every((a) => plus.has(a));
};

/**
 * 4NF: for every non-trivial X →→ Y, X is a superkey. Every FD is also an MVD, so a
 * BCNF violation is a 4NF violation too.
 */
export function check4NF(rel: Relation): Traced<FourNFReport> {
  validateRelation(rel);
  const { steps, push } = stepper("4nf");
  const keys = candidateKeys(rel).result;
  const violations: FourNFViolation[] = [];

  push({
    kind: "info",
    title: "4NF: every determinant of a list must be a key",
    reason: `For every non-trivial X →→ Y, X must be a superkey. Candidate key${keys.length === 1 ? "" : "s"} of ${rel.name}: ${keys.map(fmtSet).join(", ")}.`,
    highlight: { attrs: keys.flat(), tone: "key" },
  });

  for (const fd of rel.fds) {
    const rhs = fd.rhs.filter((a) => !fd.lhs.includes(a));
    if (!rhs.length || isSuperkeyOf(fd.lhs, rel.attrs, rel.fds)) continue;
    const v: FourNFViolation = {
      kind: "fd",
      fd,
      reason: `${fmtFD(fd)}: ${fmtSet(fd.lhs)} is not a key. Every functional dependency is also a multivalued one, so this BCNF violation breaks 4NF too.`,
    };
    violations.push(v);
    push({
      kind: "violation",
      title: `${fmtFD(fd)} breaks 4NF`,
      reason: v.reason,
      highlight: { attrs: [...fd.lhs, ...rhs], tone: "violation" },
    });
  }

  for (const mvd of rel.mvds ?? []) {
    if (isTrivialMVD(mvd, rel.attrs)) {
      push({
        kind: "no-change",
        title: `${fmtMVD(mvd)} is trivial`,
        reason: `${fmtList(mvd.lhs)} together with ${fmtList(mvd.rhs)} covers every column (or ${fmtList(mvd.rhs)} is inside ${fmtList(mvd.lhs)}), so it says nothing new.`,
        highlight: { attrs: [...mvd.lhs, ...mvd.rhs], tone: "info" },
      });
      continue;
    }
    if (isSuperkeyOf(mvd.lhs, rel.attrs, rel.fds)) {
      push({
        kind: "info",
        title: `${fmtMVD(mvd)} is fine`,
        reason: `${fmtSet(mvd.lhs)} is a superkey, so each value of it appears in one row only — nothing gets paired up.`,
        highlight: { attrs: [...mvd.lhs, ...mvd.rhs], tone: "fixed" },
      });
      continue;
    }
    const Z = rel.attrs.filter((a) => !mvd.lhs.includes(a) && !mvd.rhs.includes(a));
    const v: FourNFViolation = {
      kind: "mvd",
      mvd,
      reason:
        `${fmtMVD(mvd)}: for each ${fmtList(mvd.lhs)}, the ${fmtList(mvd.rhs)} values are a list of their own, independent of ${fmtList(Z)}. ` +
        `In one table every ${fmtList(mvd.rhs)} must be paired with every ${fmtList(Z)}, so adding one ${fmtList(mvd.rhs)} means adding a row for each ${fmtList(Z)}. ` +
        `${fmtSet(mvd.lhs)} is not a key, so this breaks 4NF.`,
    };
    violations.push(v);
    push({
      kind: "violation",
      title: `${fmtMVD(mvd)} breaks 4NF`,
      reason: v.reason,
      highlight: { attrs: [...mvd.lhs, ...mvd.rhs], tone: "violation" },
    });
  }

  push({
    kind: violations.length ? "violation" : "info",
    title: violations.length ? `${rel.name} is not in 4NF` : `${rel.name} is in 4NF`,
    reason: violations.length
      ? `${violations.length} dependenc${violations.length === 1 ? "y has" : "ies have"} a determinant that isn't a key.`
      : "Every non-trivial dependency, single- or multivalued, starts from a key.",
    highlight: { tone: violations.length ? "violation" : "fixed" },
  });
  return { result: { inFourNF: violations.length === 0, keys, violations }, steps };
}

/** First candidate key of the sub-table `attrs` (its FDs projected from `rel`). */
const pkIn = (rel: Relation, attrs: Attr[]) =>
  candidateKeys({ name: "", attrs, fds: projectFDs(rel.fds, attrs) }).result[0] ?? attrs;

/**
 * The splitting loop of 4NF decomposition, run on any starting tables (each a projection
 * of `rel`): while a table has a non-trivial X → Y or X →→ Y (restricted to it) whose X
 * is not a key of that table, split it on that dependency. Returns the new tables.
 */
export function split4NF(
  rel: Relation,
  start: DraftTable[],
  opts: NamingOptions,
  push: (s: Omit<Step, "id">) => Step,
  taken: Set<string>,
): DraftTable[] {
  type T = DraftTable;
  const pkOf = (attrs: Attr[]) => pkIn(rel, attrs);
  const nameOf = (attrs: Attr[]) => opts.names?.[fmtList(attrs)] ?? defaultTableName(attrs);
  let tables: T[] = [...start];

  for (let guard = 0; guard < 100; guard++) {
    let found: { t: T; X: Attr[]; Y: Attr[]; label: string } | null = null;
    for (const t of tables) {
      for (const fd of projectFDs(rel.fds, t.attrs)) {
        if (isSuperkeyOf(fd.lhs, t.attrs, rel.fds)) continue;
        const plus = closureSet(fd.lhs, rel.fds);
        const Y = t.attrs.filter((a) => plus.has(a) && !fd.lhs.includes(a));
        found = { t, X: fd.lhs, Y, label: fmtFD({ lhs: fd.lhs, rhs: Y }) };
        break;
      }
      if (found) break;
      for (const m of rel.mvds ?? []) {
        const r = restrictMVD(m, t.attrs);
        if (!r || isSuperkeyOf(r.lhs, t.attrs, rel.fds)) continue;
        found = { t, X: r.lhs, Y: r.rhs, label: fmtMVD(r) };
        break;
      }
      if (found) break;
    }
    if (!found) break;

    const { t, X, Y, label } = found;
    const leftAttrs = [...X, ...inOrder(Y, rel.attrs)];
    const rightAttrs = t.attrs.filter((a) => !Y.includes(a));
    const left: T = {
      name: uniqueName(nameOf(leftAttrs), taken),
      attrs: leftAttrs,
      pk: pkOf(leftAttrs),
    };
    const rightName =
      t.name === rel.name ? uniqueName(opts.remainderName ?? nameOf(rightAttrs), taken) : t.name;
    const right: T = { name: rightName, attrs: rightAttrs, pk: pkOf(rightAttrs) };

    push({
      kind: "violation",
      title: `${label} breaks 4NF in ${t.name}`,
      reason: label.includes("→→")
        ? `${fmtSet(X)} is not a key of ${t.name}, yet each ${fmtList(X)} has its own list of ${fmtList(Y)}, independent of the other columns — so every value in that list is repeated for every combination of the others.`
        : `${fmtSet(X)} is not a key of ${t.name}, yet it decides ${fmtSet(Y)} on its own — so those values get repeated for every combination of the other columns.`,
      highlight: { attrs: [...X, ...Y], relations: [t.name], tone: "violation" },
      snapshot: snap(tables),
    });
    tables = tables.flatMap((o) => (o === t ? [left, right] : [o]));
    push({
      kind: "split",
      title: `Split ${t.name} into ${left.name} and ${right.name}`,
      reason:
        `${fmtSchema(left.name, left.attrs)} stores each ${fmtList(Y)} once per ${fmtList(X)}. ` +
        `${fmtSchema(right.name, right.attrs)} keeps the rest, linked by ${fmtList(X)}. ` +
        `Joining them on ${fmtList(X)} gives back exactly the original rows, because ${label} holds.`,
      highlight: { relations: [left.name, right.name], attrs: X, tone: "fixed" },
      snapshot: snap(tables),
    });
  }

  return tables;
}

/**
 * 4NF decomposition: while a table has a non-trivial X → Y or X →→ Y with X not a key,
 * split it into X ∪ Y and the table minus Y (keeping X). FD violations are split first,
 * as in BCNF. Always lossless.
 */
export function decompose4NF(rel: Relation, opts: NamingOptions = {}): Traced<Decomposition> {
  validateRelation(rel);
  const { steps, push } = stepper("4nf-split");
  const taken = new Set<string>([rel.name]);
  const start: DraftTable[] = [{ name: rel.name, attrs: [...rel.attrs], pk: pkIn(rel, rel.attrs) }];

  push({
    kind: "info",
    title: "Look for a list that depends on a non-key",
    reason:
      "4NF needs every non-trivial X → Y and X →→ Y to have X as a key. " +
      "We find one that breaks this, split the table on it, and repeat.",
    highlight: { relations: [rel.name], tone: "info" },
    snapshot: snap(start),
  });

  const tables = split4NF(rel, start, opts, push, taken);
  if (tables.length === 1)
    push({
      kind: "info",
      title: `${rel.name} is already in 4NF`,
      reason: "No dependency starts from a non-key, so there is nothing to split.",
      highlight: { relations: [rel.name], tone: "fixed" },
      snapshot: snap(tables),
    });

  const relations = tables.map((t) => buildRelation(rel, t.name, t.attrs, t.pk));
  return { result: finish(rel, relations, push), steps };
}

/* ------------------------------------------------------------------ */
/* Join dependencies and 5NF                                            */
/* ------------------------------------------------------------------ */

export interface JoinResult {
  /** The natural join of the projections, columns in the relation's order. */
  rows: Row[];
  /** Joined rows that aren't in the original: invented ("spurious") rows. */
  spurious: Row[];
  /** Original rows the join failed to produce (always empty for a projection join). */
  missing: Row[];
}

/** Project `rows` onto each part, join the projections back, and compare with the original. */
export function joinProjections(rows: Row[], parts: Attr[][], attrs: Attr[]): JoinResult {
  const order = (r: Row) => Object.fromEntries(attrs.filter((a) => a in r).map((a) => [a, r[a]]));
  const key = (r: Row) => attrs.map((a) => String(r[a])).join("\u0000");
  const joined = parts
    .map((p) => projectRows(rows, p))
    .reduce((acc, next) => naturalJoin(acc, next))
    .map(order);
  const seen = new Set<string>();
  const unique = joined.filter((r) => (seen.has(key(r)) ? false : (seen.add(key(r)), true)));
  const original = new Set(rows.map(key));
  return {
    rows: unique,
    spurious: unique.filter((r) => !original.has(key(r))),
    missing: rows.filter((r) => !seen.has(key(r))),
  };
}

/** A join dependency is trivial when one of its parts is the whole table. */
export const isTrivialJD = (jd: JoinDependency, attrs: Attr[]) =>
  jd.parts.some((p) => attrs.every((a) => p.includes(a)));

/**
 * Is the JD implied by the candidate keys? (Fagin's test: keep merging two parts whose
 * shared columns contain a key; implied when one merged part becomes the whole table.)
 */
export function isJDImpliedByKeys(rel: Relation, jd: JoinDependency): boolean {
  const keys = candidateKeys(rel).result;
  let parts = jd.parts.map((p) => new Set(p));
  for (let changed = true; changed;) {
    changed = false;
    outer: for (let i = 0; i < parts.length; i++)
      for (let j = i + 1; j < parts.length; j++) {
        const shared = [...parts[i]].filter((a) => parts[j].has(a));
        if (keys.some((k) => k.every((a) => shared.includes(a)))) {
          parts = [
            new Set([...parts[i], ...parts[j]]),
            ...parts.filter((_, n) => n !== i && n !== j),
          ];
          changed = true;
          break outer;
        }
      }
  }
  return parts.some((p) => rel.attrs.every((a) => p.has(a)));
}

export interface FiveNFReport {
  inFiveNF: boolean;
  violations: { jd: JoinDependency; reason: string }[];
}

/** 5NF: every non-trivial join dependency is implied by the candidate keys. */
export function check5NF(rel: Relation): Traced<FiveNFReport> {
  validateRelation(rel);
  const { steps, push } = stepper("5nf");
  const violations: FiveNFReport["violations"] = [];
  push({
    kind: "info",
    title: "5NF: every join dependency must follow from the keys",
    reason:
      "A join dependency says the table can be rebuilt by joining some of its projections. " +
      "5NF allows that only when the keys already guarantee it.",
    highlight: { tone: "info" },
  });
  for (const jd of rel.jds ?? []) {
    if (isTrivialJD(jd, rel.attrs) || isJDImpliedByKeys(rel, jd)) {
      push({
        kind: "info",
        title: `${fmtJD(jd)} is fine`,
        reason: isTrivialJD(jd, rel.attrs)
          ? "One part is the whole table, so it says nothing new."
          : "The parts can be joined on keys, so the keys already guarantee it.",
        highlight: { attrs: jd.parts.flat(), tone: "fixed" },
      });
      continue;
    }
    const reason = `${fmtJD(jd)}: the table is exactly the join of these ${jd.parts.length} projections, but the shared columns aren't keys. Storing it as one table repeats facts that each smaller table states once.`;
    violations.push({ jd, reason });
    push({
      kind: "violation",
      title: `${fmtJD(jd)} breaks 5NF`,
      reason,
      highlight: { attrs: jd.parts.flat(), tone: "violation" },
    });
  }
  return { result: { inFiveNF: violations.length === 0, violations }, steps };
}

/**
 * 5NF decomposition on the first violating join dependency: one table per part. With sample
 * rows, the trace also shows that joining fewer parts invents rows while all of them don't.
 */
export function decompose5NF(rel: Relation, opts: NamingOptions = {}): Traced<Decomposition> {
  validateRelation(rel);
  const { steps, push } = stepper("5nf-split");
  const jd = check5NF(rel).result.violations[0]?.jd;
  const taken = new Set<string>();
  type T = { name: string; attrs: Attr[]; pk: Attr[] };
  let tables: T[] = [{ name: rel.name, attrs: [...rel.attrs], pk: [...rel.attrs] }];

  if (!jd) {
    push({
      kind: "info",
      title: `${rel.name} is already in 5NF`,
      reason: "No join dependency needs splitting.",
      highlight: { relations: [rel.name], tone: "fixed" },
      snapshot: snap(tables),
    });
    const only = [buildRelation(rel, rel.name, rel.attrs)];
    return { result: finish(rel, only, push), steps };
  }

  push({
    kind: "info",
    title: `Split on ${fmtJD(jd)}`,
    reason: `The business rule says ${rel.name} is always the join of ${jd.parts.map((p) => fmtSet(p)).join(", ")}. Give each part its own table.`,
    highlight: { relations: [rel.name], tone: "info" },
    snapshot: snap(tables),
  });

  tables = [];
  for (const p of jd.parts) {
    const attrs = inOrder(p, rel.attrs);
    const name = uniqueName(opts.names?.[fmtList(attrs)] ?? defaultTableName(attrs), taken);
    tables.push({
      name,
      attrs,
      pk: candidateKeys({ name, attrs, fds: projectFDs(rel.fds, attrs) }).result[0] ?? attrs,
    });
    push({
      kind: "create-relation",
      title: `Create ${name}`,
      reason: `${fmtSchema(name, attrs)} stores each ${fmtList(attrs)} pairing once.`,
      highlight: { relations: [name], attrs, tone: "fixed" },
      snapshot: snap(tables),
    });
  }

  if (rel.rows?.length) {
    const rows = rel.rows;
    for (let i = 0; i < tables.length; i++)
      for (let j = i + 1; j < tables.length; j++) {
        const two = [tables[i].attrs, tables[j].attrs];
        if (!rel.attrs.every((a) => two.flat().includes(a))) continue;
        const r = joinProjections(rows, two, rel.attrs);
        push({
          kind: r.spurious.length ? "violation" : "info",
          title: `Join only ${tables[i].name} and ${tables[j].name}`,
          reason: r.spurious.length
            ? `That gives ${r.rows.length} rows for the original ${rows.length}: ${r.spurious.length} invented, e.g. (${show(r.spurious[0], rel.attrs)}). Two tables aren't enough.`
            : `That gives back the ${rows.length} rows exactly.`,
          highlight: {
            relations: [tables[i].name, tables[j].name],
            tone: r.spurious.length ? "violation" : "fixed",
          },
          snapshot: snap(tables),
        });
      }
    const all = joinProjections(
      rows,
      tables.map((t) => t.attrs),
      rel.attrs,
    );
    push({
      kind: all.spurious.length ? "violation" : "info",
      title: `Join all ${tables.length} tables`,
      reason: all.spurious.length
        ? `The join gives ${all.spurious.length} rows that weren't there — the data doesn't follow ${fmtJD(jd)}.`
        : `Exactly the original ${rows.length} rows come back: no row lost, none invented.`,
      highlight: {
        relations: tables.map((t) => t.name),
        tone: all.spurious.length ? "violation" : "fixed",
      },
      snapshot: snap(tables),
    });
  }

  const relations = tables.map((t) => buildRelation(rel, t.name, t.attrs, t.pk));
  return { result: finish(rel, relations, push), steps };
}

/* ------------------------------------------------------------------ */
/* The whole ladder                                                     */
/* ------------------------------------------------------------------ */

export type FullNormalForm = NormalForm | "4NF" | "5NF";

/**
 * Highest normal form reached, up to 5NF, with respect to the declared FDs, MVDs and JDs.
 * (A table with no declared MVDs or JDs that reaches BCNF is reported as 5NF.)
 */
export function highestNormalForm(rel: Relation): {
  highest: FullNormalForm;
  fourNF: FourNFReport;
  fiveNF: FiveNFReport;
} {
  const nf = checkNF(rel).result;
  const fourNF = check4NF(rel).result;
  const fiveNF = check5NF(rel).result;
  const highest: FullNormalForm =
    nf.highest !== "BCNF"
      ? nf.highest
      : !fourNF.inFourNF
        ? "BCNF"
        : !fiveNF.inFiveNF
          ? "4NF"
          : "5NF";
  return { highest, fourNF, fiveNF };
}
