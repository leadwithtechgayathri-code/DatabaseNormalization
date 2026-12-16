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
import { fmtFD, fmtList, fmtSchema, stepper, validateRelation } from "./util";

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
