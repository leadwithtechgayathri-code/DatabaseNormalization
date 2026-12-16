/**
 * Lossless-join test by the chase (CLAUDE.md §5.2).
 * Build a tableau with one row per part: column A holds the "a" symbol if the part
 * has A, else a "b" symbol unique to that row. Then, for every FD X → A, rows that
 * agree on X are made to agree on A (an "a" wins over a "b"). The decomposition is
 * lossless exactly when some row ends up all "a".
 */
import type { Attr, Relation, Traced } from "./types";
import { EngineValidationError } from "./types";
import { closureSet } from "./closure";
import { fmtFD, fmtJD, fmtList, fmtMVD, fmtSchema, stepper, validateRelation } from "./util";

/** Tableau symbol: "a" (distinguished) or "b<row>" (row = 1-based part number). */
export type ChaseSymbol = string;

export interface ChaseSnapshot {
  attrs: Attr[];
  /** Part names, one per tableau row. */
  rows: string[];
  tableau: ChaseSymbol[][];
  /** Cells changed by this step, as [row, column] indexes. */
  changed: [number, number][];
}

export interface ChaseResult {
  lossless: boolean;
  /** Index of the all-"a" row, if one was found. */
  fullRow: number | null;
  tableau: ChaseSymbol[][];
}

export interface ChasePart {
  name: string;
  attrs: Attr[];
}

/** Display form: a, b₂ (subscripts are the row number). */
export function fmtSymbol(sym: ChaseSymbol): string {
  if (sym === "a") return "a";
  const sub = "₀₁₂₃₄₅₆₇₈₉";
  return `b${sym.slice(1).replace(/\d/g, (d) => sub[Number(d)])}`;
}

export function chase(rel: Relation, parts: (ChasePart | Attr[])[]): Traced<ChaseResult> {
  validateRelation(rel);
  const named: ChasePart[] = parts.map((p, i) =>
    Array.isArray(p) ? { name: `R${i + 1}`, attrs: p } : p,
  );
  for (const p of named)
    for (const a of p.attrs)
      if (!rel.attrs.includes(a))
        throw new EngineValidationError(
          `${p.name} uses "${a}", which is not a column of ${rel.name}.`,
        );

  const { steps, push } = stepper("chase");
  const attrs = rel.attrs;
  const col = (a: Attr) => attrs.indexOf(a);
  const T: ChaseSymbol[][] = named.map((p, i) =>
    attrs.map((a) => (p.attrs.includes(a) ? "a" : `b${i + 1}`)),
  );
  const snap = (changed: [number, number][] = []): ChaseSnapshot => ({
    attrs,
    rows: named.map((p) => p.name),
    tableau: T.map((r) => [...r]),
    changed,
  });
  const fullRow = () => {
    const i = T.findIndex((r) => r.every((s) => s === "a"));
    return i < 0 ? null : i;
  };

  push({
    kind: "info",
    title: "Set up the tableau",
    reason:
      `One row per new table: ${named.map((p) => fmtSchema(p.name, p.attrs)).join(", ")}. ` +
      "A row gets “a” in the columns its table has and its own “b” elsewhere. If the rules let us turn one row into all “a”s, joining the tables gives back exactly the original rows.",
    highlight: { tone: "info" },
    snapshot: snap(),
  });

  // FDs with one attribute on the right.
  const fds = rel.fds.flatMap((f) =>
    f.rhs.filter((a) => !f.lhs.includes(a)).map((a) => ({ lhs: f.lhs, rhs: [a] })),
  );

  // Multivalued and join dependencies add rows: X →→ Y is the join dependency
  // *(X ∪ Y, X ∪ rest). Rows the join of the tableau's projections has but the tableau
  // doesn't are added.
  const jds = [
    ...(rel.mvds ?? []).map((m) => ({
      label: fmtMVD(m),
      parts: [
        attrs.filter((a) => m.lhs.includes(a) || m.rhs.includes(a)),
        attrs.filter((a) => m.lhs.includes(a) || !m.rhs.includes(a)),
      ],
    })),
    ...(rel.jds ?? []).map((j) => ({ label: fmtJD(j), parts: j.parts })),
  ];
  // Rows a dependency may add before the chase gives up (wide schemas can add many).
  const MAX_ROWS = 256;
  let added = 0;
  const generate = (parts: Attr[][]): ChaseSymbol[][] => {
    type P = Map<Attr, ChaseSymbol>;
    let acc: P[] = [new Map()];
    for (const part of parts) {
      const proj = new Map<string, P>();
      for (const r of T) {
        const m: P = new Map(part.map((a) => [a, r[col(a)]]));
        proj.set(part.map((a) => m.get(a)).join("|"), m);
      }
      const next: P[] = [];
      for (const left of acc)
        for (const right of proj.values())
          if ([...right].every(([a, v]) => !left.has(a) || left.get(a) === v))
            next.push(new Map([...left, ...right]));
      acc = next;
    }
    const have = new Set(T.map((r) => r.join("|")));
    const out = new Map<string, ChaseSymbol[]>();
    for (const m of acc) {
      const row = attrs.map((a) => m.get(a)!);
      const k = row.join("|");
      if (!have.has(k)) out.set(k, row);
    }
    return [...out.values()];
  };

  let changedAny = true;
  while (changedAny && fullRow() === null) {
    changedAny = false;
    for (const fd of fds) {
      const lhsCols = fd.lhs.map(col);
      const c = col(fd.rhs[0]);
      const groups = new Map<string, number[]>();
      T.forEach((r, i) => {
        const k = lhsCols.map((j) => r[j]).join("|");
        groups.set(k, [...(groups.get(k) ?? []), i]);
      });
      for (const rows of groups.values()) {
        if (rows.length < 2) continue;
        const syms = new Set(rows.map((i) => T[i][c]));
        if (syms.size < 2) continue;
        // "a" wins; otherwise the b of the earliest row.
        const target = syms.has("a") ? "a" : T[rows[0]][c];
        const changed: [number, number][] = [];
        // Replace every changed symbol throughout the column, not only in these rows.
        const old = new Set([...syms].filter((s) => s !== target));
        T.forEach((r, i) => {
          if (old.has(r[c])) {
            r[c] = target;
            changed.push([i, c]);
          }
        });
        changedAny = true;
        push({
          kind: "chase-equate",
          title: `Apply ${fmtFD(fd)}`,
          reason:
            `Rows ${fmtList(rows.map((i) => named[i].name))} agree on ${fmtList(fd.lhs)}, so by ${fmtFD(fd)} they must agree on ${fd.rhs[0]}. ` +
            (target === "a"
              ? `One of them has “a” there, so they all become “a”.`
              : `None has “a”, so they all take ${fmtSymbol(target)}.`),
          highlight: {
            attrs: [...fd.lhs, ...fd.rhs],
            relations: rows.map((i) => named[i].name),
            tone: target === "a" ? "fixed" : "info",
          },
          snapshot: snap(changed),
        });
        if (fullRow() !== null) break;
      }
      if (fullRow() !== null) break;
    }
    if (changedAny || fullRow() !== null) continue;
    for (const jd of jds) {
      // Most "a"s first, so a capped pass still tries the rows closest to all "a"s.
      const aCount = (r: ChaseSymbol[]) => r.filter((x) => x === "a").length;
      const fresh = generate(jd.parts)
        .sort((x, y) => aCount(y) - aCount(x))
        .slice(0, MAX_ROWS - T.length);
      if (!fresh.length) continue;
      const first = T.length;
      for (const row of fresh) {
        T.push(row);
        named.push({ name: `new ${++added}`, attrs: [] });
      }
      changedAny = true;
      const full = fullRow();
      push({
        kind: "chase-equate",
        title: `Apply ${jd.label}`,
        reason:
          `${jd.label} says that whenever rows match on the shared columns of ${jd.parts.map((p) => `{${fmtList(p)}}`).join(" and ")}, ` +
          `their combination is a row too. That adds ${fresh.length} row${fresh.length === 1 ? "" : "s"} to the tableau` +
          (full !== null ? `, and row ${named[full].name} is all “a”s.` : "."),
        highlight: { tone: full !== null ? "fixed" : "info" },
        snapshot: snap(
          fresh.flatMap((_, i) => attrs.map((__, c) => [first + i, c] as [number, number])),
        ),
      });
      if (full !== null || T.length >= MAX_ROWS) break;
    }
    if (T.length >= MAX_ROWS) break;
  }

  const full = fullRow();
  push({
    kind: "chase-done",
    title: full !== null ? "A row of all “a”s — lossless" : "No row of all “a”s — lossy",
    reason:
      full !== null
        ? `Row ${named[full].name} is all “a”s, so joining the tables always gives back exactly the original rows — no rows lost, no fake rows.`
        : "No rule can change the tableau any further and no row is all “a”s. Joining these tables can create rows that were never in the original (spurious rows).",
    highlight: {
      relations: full !== null ? [named[full].name] : [],
      tone: full !== null ? "fixed" : "violation",
    },
    snapshot: snap(),
  });

  return { result: { lossless: full !== null, fullRow: full, tableau: T }, steps };
}

export interface BinaryTestResult {
  /** Columns the two tables share. */
  common: Attr[];
  /** {common}⁺ under the table's rules. */
  closure: Attr[];
  /** Which table the shared columns decide completely (a key of that table), if any. */
  decides: "first" | "second" | "both" | null;
  lossless: boolean;
}

/**
 * The quick lossless test for a split into two tables: it is lossless exactly when the
 * shared columns decide every column of one of the tables (R1 ∩ R2 → R1 or R1 ∩ R2 → R2).
 */
export function binaryLosslessTest(rel: Relation, first: Attr[], second: Attr[]): BinaryTestResult {
  validateRelation(rel);
  for (const a of [...first, ...second])
    if (!rel.attrs.includes(a))
      throw new EngineValidationError(`"${a}" is not a column of ${rel.name}.`);
  const missing = rel.attrs.filter((a) => !first.includes(a) && !second.includes(a));
  if (missing.length)
    throw new EngineValidationError(`The two tables leave out ${fmtList(missing)}.`);
  const common = first.filter((a) => second.includes(a));
  const cl = closureSet(common, rel.fds);
  const f = first.every((a) => cl.has(a));
  const s = second.every((a) => cl.has(a));
  return {
    common,
    closure: rel.attrs.filter((a) => cl.has(a)),
    decides: f && s ? "both" : f ? "first" : s ? "second" : null,
    lossless: f || s,
  };
}
