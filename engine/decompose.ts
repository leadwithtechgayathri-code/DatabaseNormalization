/**
 * Decomposition algorithms (CLAUDE.md §5.2): 2NF, 3NF synthesis and BCNF.
 * Each returns the new tables (with keys, foreign keys, projected FDs and rows)
 * plus a step trace whose snapshots are the tables at that point, for DecompositionView.
 */
import { closureSet } from "./closure";
import { candidateKeys, combinations, primeAttributes } from "./keys";
import { combineByLhs, minimalCover } from "./minimalCover";
import { isDependencyPreserving } from "./preservation";
import { projectFDs } from "./project";
import { projectRows } from "./integrity";
import type { Attr, FD, Relation, Step, Traced } from "./types";
import { fmtFD, fmtList, fmtSchema, fmtSet, inOrder, stepper, validateRelation } from "./util";

export interface ForeignKey {
  attrs: Attr[];
  references: string;
}

/** A table produced by a decomposition. */
export interface SchemaRelation extends Relation {
  keys: Attr[][];
  /** The primary key: the determinant that created the table, else its first candidate key. */
  pk: Attr[];
  fks: ForeignKey[];
}

export interface Decomposition {
  relations: SchemaRelation[];
  /** Original FDs that can no longer be enforced inside a single table. */
  lost: FD[];
}

/** What a decomposition step's `snapshot` holds. */
export interface DecompositionSnapshot {
  relations: { name: string; attrs: Attr[]; pk: Attr[] }[];
}

export interface NamingOptions {
  /**
   * Table names by determinant, written as a list: { "OrderID": "Orders",
   * "OrderID, ProductID": "OrderItems" }. Missing ones get a default name.
   */
  names?: Record<string, string>;
  /** Name of what is left of the original table after splitting (default: its name). */
  remainderName?: string;
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                       */
/* ------------------------------------------------------------------ */

/** Default table name for a determinant: CustomerID → Customers, Pincode → Pincodes. */
export function defaultTableName(determinant: Attr[]): string {
  const base = determinant.map((a) => a.replace(/(ID|Id|No|Code)$/, "") || a).join("");
  if (/s$/.test(base)) return base;
  // Category → Categories, but Day → Days.
  return /[^aeiou]y$/i.test(base) ? `${base.slice(0, -1)}ies` : `${base}s`;
}

export function nameFor(determinant: Attr[], opts: NamingOptions) {
  return opts.names?.[fmtList(determinant)] ?? defaultTableName(determinant);
}

export function uniqueName(name: string, taken: Set<string>) {
  let n = name;
  for (let i = 2; taken.has(n); i++) n = `${name}${i}`;
  taken.add(n);
  return n;
}

/** Build a table on `attrs`: projected FDs, candidate keys, chosen primary key, rows. */
export function buildRelation(
  source: Relation,
  name: string,
  attrs: Attr[],
  preferredPk?: Attr[],
): SchemaRelation {
  // Callers order the columns (key first); keep that order.
  const ordered = [...new Set(attrs)];
  // Group the projected rules by left side so each table reads like the store's rules
  // (CustomerID → CustomerName, CustomerCity rather than two one-column rules).
  const fds = combineByLhs(projectFDs(source.fds, ordered)).map((f) => ({
    lhs: inOrder(f.lhs, ordered),
    rhs: inOrder(f.rhs, ordered),
  }));
  const base: Relation = { name, attrs: ordered, fds };
  const keys = candidateKeys(base).result;
  const pkMatch =
    preferredPk &&
    keys.find((k) => k.length === preferredPk.length && k.every((a) => preferredPk.includes(a)));
  const pk = pkMatch ?? keys[0] ?? ordered;
  return {
    ...base,
    keys,
    pk: inOrder(pk, ordered),
    fks: [],
    ...(source.rows ? { rows: projectRows(source.rows, ordered) } : {}),
  };
}

/**
 * Foreign keys between decomposed tables: table A references table B when B's primary
 * key appears in A and is not A's whole primary key (two tables sharing one key are left alone).
 */
export function inferForeignKeys(relations: SchemaRelation[]): SchemaRelation[] {
  return relations.map((a) => {
    const fks: ForeignKey[] = [];
    for (const b of relations) {
      if (a === b) continue;
      const inA = b.pk.every((x) => a.attrs.includes(x));
      const samePk = b.pk.length === a.pk.length && b.pk.every((x) => a.pk.includes(x));
      if (inA && !samePk) fks.push({ attrs: [...b.pk], references: b.name });
    }
    return { ...a, fks };
  });
}

/** Snapshot of the tables at one step of a decomposition (what DecompositionView draws). */
export const snap = (
  rels: { name: string; attrs: Attr[]; pk: Attr[] }[],
): DecompositionSnapshot => ({
  relations: rels.map((r) => ({ name: r.name, attrs: [...r.attrs], pk: [...r.pk] })),
});

/** Adds FK link steps and the final "Done" step, and runs the preservation test. */
export function finish(
  rel: Relation,
  relations: SchemaRelation[],
  push: (s: Omit<Step, "id">) => Step,
): Decomposition {
  const withFks = inferForeignKeys(relations);
  const { result } = isDependencyPreserving(
    rel,
    withFks.map((r) => r.attrs),
  );
  for (const r of withFks)
    if (r.fks.length)
      push({
        kind: "info",
        title: `Link ${r.name} to ${r.fks.map((f) => f.references).join(" and ")}`,
        reason: r.fks
          .map(
            (f) =>
              `${r.name}.${fmtList(f.attrs)} is a foreign key: it points at the primary key of ${f.references}, so the tables can be joined back.`,
          )
          .join(" "),
        highlight: {
          relations: [r.name, ...r.fks.map((f) => f.references)],
          attrs: r.fks.flatMap((f) => f.attrs),
          tone: "fk",
        },
        snapshot: snap(withFks),
      });
  push({
    kind: result.lost.length ? "violation" : "info",
    title: result.lost.length ? "Done — but a rule was lost" : "Done",
    reason:
      `${withFks.length} table${withFks.length === 1 ? "" : "s"}: ${withFks.map((r) => `${fmtSchema(r.name, r.attrs)}`).join(", ")}.` +
      (result.lost.length
        ? ` These rules can no longer be checked inside one table: ${result.lost.map(fmtFD).join("; ")}.`
        : " Every original rule can still be checked inside a single table."),
    highlight: {
      relations: withFks.map((r) => r.name),
      tone: result.lost.length ? "violation" : "fixed",
    },
    snapshot: snap(withFks),
  });
  return { relations: withFks, lost: result.lost };
}

/* ------------------------------------------------------------------ */
/* 2NF                                                                  */
/* ------------------------------------------------------------------ */

/**
 * Remove partial dependencies: for each proper part S of a candidate key (smallest first),
 * move the non-prime attributes that S determines into a new table (S ∪ those),
 * keeping S in the remaining table as a foreign key.
 */
export function decompose2NF(rel: Relation, opts: NamingOptions = {}): Traced<Decomposition> {
  validateRelation(rel);
  const { steps, push } = stepper("2nf");
  const keys = candidateKeys(rel).result;
  const prime = new Set(primeAttributes(rel, keys));
  const taken = new Set<string>();
  const moved = new Set<Attr>();
  const parts: { name: string; attrs: Attr[]; pk: Attr[] }[] = [];
  let remaining = [...rel.attrs];

  push({
    kind: "info",
    title: "Look at each part of the key",
    reason:
      `Candidate key${keys.length === 1 ? "" : "s"}: ${keys.map(fmtSet).join(", ")}. ` +
      "A partial dependency is a non-prime attribute that depends on only part of a key. " +
      "We check every smaller part of each key, smallest first.",
    highlight: { attrs: [...prime], tone: "key" },
    snapshot: snap([{ name: rel.name, attrs: remaining, pk: keys[0] ?? [] }]),
  });

  const subsets: Attr[][] = [];
  for (const k of keys)
    for (let size = 1; size < k.length; size++)
      for (const S of combinations(k, size))
        if (!subsets.some((x) => x.length === S.length && x.every((a) => S.includes(a))))
          subsets.push(S);

  for (const S of subsets) {
    const plus = closureSet(S, rel.fds);
    const dep = rel.attrs.filter(
      (a) => plus.has(a) && !prime.has(a) && !S.includes(a) && !moved.has(a),
    );
    if (!dep.length) continue;
    const name = uniqueName(nameFor(S, opts), taken);
    dep.forEach((a) => moved.add(a));
    remaining = remaining.filter((a) => !dep.includes(a));
    parts.push({ name, attrs: [...S, ...dep], pk: [...S] });
    push({
      kind: "split",
      title: `Move what ${fmtList(S)} decides into ${name}`,
      reason:
        `${fmtSet(S)} is only part of the key, yet it decides ${fmtSet(dep)} — a partial dependency. ` +
        `Those columns move to a new table ${name} with key ${fmtSet(S)}; ${fmtList(S)} stays behind to link the tables.`,
      highlight: { attrs: [...S, ...dep], relations: [name], tone: "partial" },
      snapshot: snap([
        ...parts,
        { name: opts.remainderName ?? rel.name, attrs: remaining, pk: keys[0] ?? [] },
      ]),
    });
  }

  if (!parts.length) {
    push({
      kind: "info",
      title: "Already in 2NF",
      reason: keys.every((k) => k.length === 1)
        ? "Every candidate key is a single attribute, so nothing can depend on just part of a key."
        : "No non-prime attribute depends on only part of a key, so no split is needed.",
      highlight: { relations: [rel.name], tone: "fixed" },
      snapshot: snap([{ name: rel.name, attrs: rel.attrs, pk: keys[0] ?? [] }]),
    });
  }

  const remainderName = parts.length ? uniqueName(opts.remainderName ?? rel.name, taken) : rel.name;
  const relations = [
    ...parts.map((p) => buildRelation(rel, p.name, p.attrs, p.pk)),
    buildRelation(rel, remainderName, remaining, keys[0]),
  ];
  return { result: finish(rel, relations, push), steps };
}

/* ------------------------------------------------------------------ */
/* 3NF synthesis                                                        */
/* ------------------------------------------------------------------ */

/**
 * The standard 3NF synthesis algorithm:
 * 1. compute a minimal cover and group it by left side;
 * 2. make one table per group (left side ∪ right sides);
 * 3. if no table contains a candidate key, add one that does;
 * 4. drop any table whose columns all appear in another table.
 * The result is always lossless and dependency preserving.
 */
export function synthesize3NF(
  rel: Relation,
  opts: NamingOptions & { keyName?: string } = {},
): Traced<Decomposition> {
  validateRelation(rel);
  const { steps, push } = stepper("3nf");
  const tables = synthesisTables(rel, opts, push, new Set<string>());
  const relations = tables.map((t) => buildRelation(rel, t.name, t.attrs, t.pk));
  return { result: finish(rel, relations, push), steps };
}

/** A table during a decomposition: name, columns and chosen key. */
export interface DraftTable {
  name: string;
  attrs: Attr[];
  pk: Attr[];
}

/**
 * The table-building part of 3NF synthesis (see synthesize3NF), without foreign keys or
 * the final preservation check, so longer pipelines can continue from its tables.
 */
export function synthesisTables(
  rel: Relation,
  opts: NamingOptions & { keyName?: string },
  push: (s: Omit<Step, "id">) => Step,
  taken: Set<string>,
): DraftTable[] {
  const cover = minimalCover(rel.fds).result;
  const groups = combineByLhs(cover).map((g) => ({
    lhs: inOrder(g.lhs, rel.attrs),
    rhs: inOrder(g.rhs, rel.attrs),
  }));

  push({
    kind: "info",
    title: "Start from a minimal cover",
    reason:
      cover.length === 0
        ? "There are no non-trivial dependencies, so there is nothing to group."
        : `Tidied rules, grouped by left side: ${groups.map(fmtFD).join("; ")}.`,
    highlight: { tone: "info" },
    snapshot: snap([{ name: rel.name, attrs: rel.attrs, pk: [] }]),
  });

  let tables: DraftTable[] = [];
  for (const g of groups) {
    const attrs = [...g.lhs, ...g.rhs.filter((a) => !g.lhs.includes(a))];
    // A group that already holds every column is the original table: keep its name.
    const whole = attrs.length === rel.attrs.length && !opts.names?.[fmtList(g.lhs)];
    const name = uniqueName(whole ? rel.name : nameFor(g.lhs, opts), taken);
    tables.push({ name, attrs, pk: g.lhs });
    push({
      kind: "create-relation",
      title: `Create ${name}`,
      reason: `${fmtFD(g)} becomes its own table ${fmtSchema(name, [...g.lhs, ...g.rhs])}, with ${fmtSet(g.lhs)} as its key.`,
      highlight: { attrs: [...g.lhs, ...g.rhs], relations: [name], tone: "fixed" },
      snapshot: snap(tables),
    });
  }

  const keys = candidateKeys(rel).result;
  const holder = tables.find((t) => keys.some((k) => k.every((a) => t.attrs.includes(a))));
  if (holder) {
    push({
      kind: "info",
      title: `${holder.name} already holds a key`,
      reason: `${holder.name} contains the candidate key ${fmtSet(keys.find((k) => k.every((a) => holder.attrs.includes(a)))!)}, so joining the tables gives back exactly the original rows.`,
      highlight: { relations: [holder.name], tone: "key" },
      snapshot: snap(tables),
    });
  } else {
    const key = inOrder(keys[0] ?? rel.attrs, rel.attrs);
    const name = uniqueName(opts.keyName ?? nameFor(key, opts), taken);
    tables.push({ name, attrs: key, pk: key });
    push({
      kind: "create-relation",
      title: `Add a key table ${name}`,
      reason: `No table contains a whole candidate key, so the tables couldn't be joined back reliably. Adding ${fmtSchema(name, key)} fixes that.`,
      highlight: { attrs: key, relations: [name], tone: "key" },
      snapshot: snap(tables),
    });
  }

  for (const t of [...tables]) {
    const bigger = tables.find(
      (o) =>
        o !== t &&
        t.attrs.every((a) => o.attrs.includes(a)) &&
        // Same columns: keep the earlier table.
        (o.attrs.length > t.attrs.length || tables.indexOf(o) < tables.indexOf(t)),
    );
    if (!bigger) continue;
    tables = tables.filter((o) => o !== t);
    push({
      kind: "merge",
      title: `Drop ${t.name}`,
      reason: `Every column of ${t.name} is already in ${bigger.name}, so ${t.name} adds nothing.`,
      highlight: { relations: [t.name, bigger.name], tone: "info" },
      snapshot: snap(tables),
    });
  }

  return tables;
}

/* ------------------------------------------------------------------ */
/* BCNF                                                                 */
/* ------------------------------------------------------------------ */

/**
 * BCNF decomposition: while some table has a non-trivial X → Y whose X is not a superkey
 * of that table, split it into (X ∪ X⁺) and (the table minus X⁺, keeping X).
 * X⁺ here means everything X decides inside the table, which gives fewer, larger splits.
 * Always lossless; reports any dependency that is lost.
 */
export function decomposeBCNF(rel: Relation, opts: NamingOptions = {}): Traced<Decomposition> {
  validateRelation(rel);
  const { steps, push } = stepper("bcnf");
  const taken = new Set<string>([rel.name]);
  const rootName = rel.name;

  type T = { name: string; attrs: Attr[]; pk: Attr[] };
  const pkOf = (attrs: Attr[]) =>
    candidateKeys({ name: "", attrs, fds: projectFDs(rel.fds, attrs) }).result[0] ?? attrs;
  let tables: T[] = [{ name: rel.name, attrs: [...rel.attrs], pk: pkOf(rel.attrs) }];

  push({
    kind: "info",
    title: "Look for a determinant that isn't a key",
    reason:
      "BCNF needs every non-trivial dependency X → Y to have X as a superkey. " +
      "We look for one that breaks this, split the table on it, and repeat until none are left.",
    highlight: { relations: [rel.name], tone: "info" },
    snapshot: snap(tables),
  });

  for (let guard = 0; guard < 100; guard++) {
    let found: { t: T; X: Attr[]; Y: Attr[] } | null = null;
    for (const t of tables) {
      for (const fd of projectFDs(rel.fds, t.attrs)) {
        const plus = closureSet(fd.lhs, rel.fds);
        if (t.attrs.every((a) => plus.has(a))) continue; // X is a superkey of t
        const Y = t.attrs.filter((a) => plus.has(a) && !fd.lhs.includes(a));
        found = { t, X: fd.lhs, Y };
        break;
      }
      if (found) break;
    }
    if (!found) break;

    const { t, X, Y } = found;
    const leftName = uniqueName(nameFor(X, opts), taken);
    const rightName =
      t.name === rootName && opts.remainderName ? uniqueName(opts.remainderName, taken) : t.name;
    const left: T = { name: leftName, attrs: [...X, ...inOrder(Y, rel.attrs)], pk: X };
    const rightAttrs = t.attrs.filter((a) => !Y.includes(a));
    const right: T = { name: rightName, attrs: rightAttrs, pk: pkOf(rightAttrs) };

    push({
      kind: "violation",
      title: `${fmtFD({ lhs: X, rhs: Y })} breaks BCNF in ${t.name}`,
      reason: `${fmtSet(X)} decides ${fmtSet(Y)}, but ${fmtSet(X)} is not a key of ${t.name} — it doesn't decide the whole row.`,
      highlight: { attrs: [...X, ...Y], relations: [t.name], tone: "violation" },
      snapshot: snap(tables),
    });

    tables = tables.flatMap((o) => (o === t ? [left, right] : [o]));
    push({
      kind: "split",
      title: `Split ${t.name} into ${left.name} and ${right.name}`,
      reason:
        `${fmtSchema(left.name, left.attrs)} keeps the fact "${fmtList(X)} decides ${fmtList(Y)}" once, with ${fmtSet(X)} as its key. ` +
        `${fmtSchema(right.name, right.attrs)} keeps the rest, plus ${fmtList(X)} to link them. ` +
        "The split is lossless because the shared columns are a key of one side.",
      highlight: { relations: [left.name, right.name], attrs: X, tone: "fixed" },
      snapshot: snap(tables),
    });
  }

  if (tables.length === 1)
    push({
      kind: "info",
      title: "Already in BCNF",
      reason: "Every non-trivial dependency's left side is a superkey, so no split is needed.",
      highlight: { relations: [rel.name], tone: "fixed" },
      snapshot: snap(tables),
    });

  const relations = tables.map((t) => buildRelation(rel, t.name, t.attrs, t.pk));
  return { result: finish(rel, relations, push), steps };
}
