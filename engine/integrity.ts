import type { Attr, Cell, Row } from "./types";

const k = (r: Row, attrs: Attr[]) => attrs.map((a) => String(r[a] as Cell)).join("\u0000");

/** Rows whose foreign key points at no parent row (NULL foreign keys are allowed). */
export function findOrphans(child: Row[], fk: Attr[], parent: Row[], pk: Attr[]): number[] {
  const keys = new Set(parent.map((r) => k(r, pk)));
  return child.flatMap((r, i) =>
    fk.some((a) => r[a] === null || r[a] === undefined) ||
    keys.has(fk.map((a) => String(r[a])).join("\u0000"))
      ? []
      : [i],
  );
}

/** Child rows that reference a given parent row (they would be orphaned if it were deleted). */
export function referencingRows(child: Row[], fk: Attr[], parentRow: Row, pk: Attr[]): number[] {
  const target = pk.map((a) => String(parentRow[a])).join("\u0000");
  return child.flatMap((r, i) =>
    fk.map((a) => String(r[a])).join("\u0000") === target ? [i] : [],
  );
}

/** Distinct rows of a projection onto `attrs` (what a decomposed table would hold). */
export function projectRows(rows: Row[], attrs: Attr[]): Row[] {
  const seen = new Set<string>();
  const out: Row[] = [];
  for (const r of rows) {
    const key = k(r, attrs);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(Object.fromEntries(attrs.map((a) => [a, r[a]])));
  }
  return out;
}
