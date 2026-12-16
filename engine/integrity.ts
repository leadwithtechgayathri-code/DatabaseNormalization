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

/**
 * Natural join of two row sets: rows that agree on every shared column are combined.
 * Used to show what a decomposition "means" when its tables are put back together.
 */
export function naturalJoin(left: Row[], right: Row[]): Row[] {
  if (!left.length || !right.length) return [];
  const shared = Object.keys(left[0]).filter((a) => a in right[0]);
  const out: Row[] = [];
  for (const l of left)
    for (const r of right) if (shared.every((a) => l[a] === r[a])) out.push({ ...l, ...r });
  return out;
}
