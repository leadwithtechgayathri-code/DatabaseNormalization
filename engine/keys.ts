import { closureSet } from "./closure";
import type { Attr, Relation, Traced } from "./types";
import { fmtList, fmtSet, inOrder, stepper, validateRelation } from "./util";

export interface KeyBuckets {
  /** Never on the right of any FD → nothing can determine them → in every key. */
  mustBeInKey: Attr[];
  /** Only ever on the right → always determined by something else → in no key. */
  neverInKey: Attr[];
  /** Everything else: we have to test these. */
  maybe: Attr[];
}

export interface KeySnapshot {
  testing: Attr[];
  closure: Attr[];
  keys: Attr[][];
}

/** Largest number of "maybe" attributes we enumerate subsets of (2^n combinations). */
export const MAX_MAYBE_ATTRS = 16;

/** Is `attrs` a superkey of `rel` (its closure covers every attribute)? */
export function isSuperkey(attrs: Attr[], rel: Relation): boolean {
  const c = closureSet(attrs, rel.fds);
  return rel.attrs.every((a) => c.has(a));
}

/** Split attributes into the must / never / maybe buckets used to prune the key search. */
export function keyBuckets(rel: Relation): KeyBuckets {
  // Trivial parts of FDs (A on both sides) don't tell us anything, so ignore them.
  const onLeft = new Set<Attr>();
  const onRight = new Set<Attr>();
  for (const fd of rel.fds) {
    fd.lhs.forEach((a) => onLeft.add(a));
    fd.rhs.filter((a) => !fd.lhs.includes(a)).forEach((a) => onRight.add(a));
  }
  const mustBeInKey = rel.attrs.filter((a) => !onRight.has(a));
  const neverInKey = rel.attrs.filter((a) => onRight.has(a) && !onLeft.has(a));
  const maybe = rel.attrs.filter((a) => onRight.has(a) && onLeft.has(a));
  return { mustBeInKey, neverInKey, maybe };
}

/**
 * Every candidate key (minimal superkey) of the relation, smallest first.
 * Uses the bucket shortcut, then tests combinations of "maybe" attributes
 * in increasing size, skipping any combination that contains a key already found.
 */
export function candidateKeys(rel: Relation): Traced<Attr[][]> {
  validateRelation(rel);
  const { steps, push } = stepper("keys");
  const b = keyBuckets(rel);
  const keys: Attr[][] = [];
  const all = fmtSet(rel.attrs);

  push({
    kind: "info",
    title: "Sort the attributes into buckets",
    reason:
      `Must be in every key: ${fmtSet(b.mustBeInKey)} (they never appear on the right of an arrow, so nothing else can determine them). ` +
      `Never in a key: ${fmtSet(b.neverInKey)} (they only appear on the right, so something else always determines them). ` +
      `Still to test: ${fmtSet(b.maybe)}.`,
    highlight: { attrs: b.mustBeInKey, tone: "key" },
    snapshot: { buckets: b },
  });

  const core = b.mustBeInKey;
  const coreClosure = closureSet(core, rel.fds);
  if (rel.attrs.every((a) => coreClosure.has(a))) {
    keys.push(core);
    push({
      kind: "found-key",
      title: `${fmtSet(core)} is the only candidate key`,
      reason: `${fmtSet(core)}⁺ already covers all of ${all}, and every key must contain ${fmtSet(core)} — so it is the one and only candidate key.`,
      highlight: { attrs: core, tone: "key" },
      snapshot: {
        testing: core,
        closure: inOrder(coreClosure, rel.attrs),
        keys: [...keys],
      } satisfies KeySnapshot,
    });
    return { result: keys, steps };
  }

  if (core.length > 0) {
    push({
      kind: "info",
      title: `${fmtSet(core)} alone is not enough`,
      reason: `${fmtSet(core)}⁺ = ${fmtSet(inOrder(coreClosure, rel.attrs))}, which misses some attributes, so we add attributes from the "still to test" bucket.`,
      highlight: { attrs: core, tone: "info" },
      snapshot: {
        testing: core,
        closure: inOrder(coreClosure, rel.attrs),
        keys: [],
      } satisfies KeySnapshot,
    });
  }

  if (b.maybe.length > MAX_MAYBE_ATTRS) {
    throw new Error(
      `Too many attributes to test (${b.maybe.length}); the key finder handles up to ${MAX_MAYBE_ATTRS}.`,
    );
  }

  let skipped = 0;
  for (let size = 1; size <= b.maybe.length; size++) {
    for (const combo of combinations(b.maybe, size)) {
      const candidate = inOrder([...core, ...combo], rel.attrs);
      if (keys.some((k) => k.every((a) => candidate.includes(a)))) {
        skipped++;
        continue;
      }
      const c = closureSet(candidate, rel.fds);
      const isKey = rel.attrs.every((a) => c.has(a));
      const snap: KeySnapshot = {
        testing: candidate,
        closure: inOrder(c, rel.attrs),
        keys: [...keys],
      };
      if (isKey) {
        keys.push(candidate);
        snap.keys = [...keys];
        push({
          kind: "found-key",
          title: `${fmtSet(candidate)} is a candidate key`,
          reason: `${fmtSet(candidate)}⁺ = ${all} (every attribute), and no smaller set inside it is a key, so it is a candidate key.`,
          highlight: { attrs: candidate, tone: "key" },
          snapshot: snap,
        });
      } else {
        const missing = rel.attrs.filter((a) => !c.has(a));
        push({
          kind: "no-change",
          title: `${fmtSet(candidate)} is not a key`,
          reason: `${fmtSet(candidate)}⁺ = ${fmtSet(snap.closure)} — it can't reach ${fmtList(missing)}.`,
          highlight: { attrs: candidate, tone: "info" },
          snapshot: snap,
        });
      }
    }
  }

  push({
    kind: "info",
    title: keys.length === 1 ? "One candidate key" : `${keys.length} candidate keys`,
    reason:
      `Candidate keys: ${keys.map(fmtSet).join(", ")}.` +
      (skipped > 0
        ? ` We skipped ${skipped} larger combination${skipped === 1 ? "" : "s"} because they already contain a key, so they could only be superkeys, not minimal keys.`
        : ""),
    highlight: { attrs: [...new Set(keys.flat())], tone: "key" },
    snapshot: { testing: [], closure: [], keys: [...keys] } satisfies KeySnapshot,
  });

  return { result: keys, steps };
}

/** Attributes that belong to at least one candidate key. */
export function primeAttributes(rel: Relation, keys = candidateKeys(rel).result): Attr[] {
  const s = new Set(keys.flat());
  return rel.attrs.filter((a) => s.has(a));
}

/** All k-element combinations of `xs`, in order. */
export function* combinations<T>(xs: T[], k: number, start = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === k) {
    yield [...acc];
    return;
  }
  for (let i = start; i <= xs.length - (k - acc.length); i++) {
    acc.push(xs[i]);
    yield* combinations(xs, k, i + 1, acc);
    acc.pop();
  }
}
