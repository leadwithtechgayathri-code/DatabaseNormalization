import { closureSet } from "./closure";
import { candidateKeys, combinations, primeAttributes } from "./keys";
import type { Attr, FD, Relation, Row, Traced } from "./types";
import { fdId, fmtFD, fmtList, fmtSet, inOrder, stepper, validateRelation } from "./util";

/* ------------------------------------------------------------------ */
/* FD classification                                                   */
/* ------------------------------------------------------------------ */

export type FDKind = "trivial" | "full" | "partial" | "transitive" | "non-key-determinant";

export interface FDClassification {
  kind: FDKind;
  /** Plain-English explanation for the learner. */
  reason: string;
  /** The candidate key the LHS is part of (for partial dependencies). */
  key?: Attr[];
  /** The non-trivial right-hand attributes this classification is about. */
  attrs: Attr[];
}

interface KeyInfo {
  keys: Attr[][];
  prime: Set<Attr>;
}

function keyInfo(rel: Relation): KeyInfo {
  const keys = candidateKeys(rel).result;
  return { keys, prime: new Set(primeAttributes(rel, keys)) };
}

const isProperSubset = (a: Attr[], b: Attr[]) =>
  a.length < b.length && a.every((x) => b.includes(x));

/**
 * Classify one FD X → Y within a relation.
 * - trivial: Y ⊆ X.
 * - full: X is a superkey (a key determines the attributes — this is what we want).
 * - partial: X is a proper part of a candidate key and Y contains a non-prime attribute.
 * - transitive: X is not a superkey, not part of a key, and Y contains a non-prime attribute
 *   (so Y depends on the key only "through" X).
 * - non-key-determinant: X is not a superkey but every attribute of Y is prime
 *   (allowed by 3NF, forbidden by BCNF).
 */
export function classifyFD(fd: FD, rel: Relation, info: KeyInfo = keyInfo(rel)): FDClassification {
  const X = fd.lhs;
  const Y = fd.rhs.filter((a) => !X.includes(a));
  const fx = fmtSet(X);
  if (Y.length === 0) {
    return {
      kind: "trivial",
      attrs: [],
      reason: `${fmtFD(fd)} is trivial: the right side is already part of the left side, so it tells us nothing new.`,
    };
  }
  const c = closureSet(X, rel.fds);
  if (rel.attrs.every((a) => c.has(a))) {
    return {
      kind: "full",
      attrs: Y,
      reason: `${fx} is a superkey (it determines every attribute), so ${fmtList(Y)} depending on it is exactly what we want.`,
    };
  }
  const nonPrime = Y.filter((a) => !info.prime.has(a));
  if (nonPrime.length === 0) {
    return {
      kind: "non-key-determinant",
      attrs: Y,
      reason: `${fx} is not a superkey, yet it determines ${fmtList(Y)}. Because ${fmtList(Y)} ${Y.length === 1 ? "is" : "are"} part of a candidate key (prime), 3NF allows this — but BCNF does not.`,
    };
  }
  const key = info.keys.find((k) => isProperSubset(X, k));
  if (key) {
    return {
      kind: "partial",
      key,
      attrs: nonPrime,
      reason: `${fmtFD({ lhs: X, rhs: nonPrime })} is a partial dependency: ${fx} is only part of the key ${fmtSet(key)}, yet it alone decides ${fmtList(nonPrime)}.`,
    };
  }
  return {
    kind: "transitive",
    attrs: nonPrime,
    reason: `${fmtFD({ lhs: X, rhs: nonPrime })} is a transitive dependency: ${fx} is not a key, so ${fmtList(nonPrime)} depend${nonPrime.length === 1 ? "s" : ""} on the key only indirectly — key → ${fmtList(X)} → ${fmtList(nonPrime)}.`,
  };
}

/* ------------------------------------------------------------------ */
/* 1NF                                                                  */
/* ------------------------------------------------------------------ */

export interface NonAtomicCell {
  row: number;
  attr: Attr;
  value: string;
  parts: string[];
}

export interface RepeatingGroup {
  stem: string;
  attrs: Attr[];
}

export interface OneNFReport {
  ok: boolean;
  nonAtomic: NonAtomicCell[];
  repeatingGroups: RepeatingGroup[];
}

/** Splits a cell like "P1 Pen ×2, P2 Notebook ×1" into its list items, if it is a list. */
export function listParts(value: unknown): string[] | null {
  if (typeof value !== "string") return null;
  const parts = value
    .split(/\s*[,;|]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : null;
}

/**
 * 1NF check on sample rows: finds cells that hold a list (non-atomic values)
 * and numbered column families such as Phone1, Phone2 (repeating groups).
 */
export function check1NF(
  rows: Row[],
  attrs: Attr[] = rows[0] ? Object.keys(rows[0]) : [],
): OneNFReport {
  const nonAtomic: NonAtomicCell[] = [];
  rows.forEach((row, i) => {
    for (const attr of attrs) {
      const parts = listParts(row[attr]);
      if (parts) nonAtomic.push({ row: i, attr, value: String(row[attr]), parts });
    }
  });

  const stems = new Map<string, Attr[]>();
  for (const a of attrs) {
    const m = /^(.*?[A-Za-z_])(\d+)$/.exec(a);
    if (m) stems.set(m[1], [...(stems.get(m[1]) ?? []), a]);
  }
  const repeatingGroups = [...stems.entries()]
    .filter(([, as]) => as.length > 1)
    .map(([stem, as]) => ({ stem, attrs: as }));

  return { ok: nonAtomic.length === 0 && repeatingGroups.length === 0, nonAtomic, repeatingGroups };
}

/* ------------------------------------------------------------------ */
/* checkNF                                                              */
/* ------------------------------------------------------------------ */

export type NormalForm = "UNF" | "1NF" | "2NF" | "3NF" | "BCNF";
export const NF_LADDER: NormalForm[] = ["UNF", "1NF", "2NF", "3NF", "BCNF"];

export interface Violation {
  /** The normal form this breaks. */
  nf: Exclude<NormalForm, "UNF">;
  kind: "non-atomic" | "repeating-group" | "partial" | "transitive" | "non-key-determinant";
  fd?: FD;
  attrs: Attr[];
  rows?: number[];
  reason: string;
}

export interface NFReport {
  /** Highest normal form the relation satisfies. */
  highest: NormalForm;
  keys: Attr[][];
  prime: Attr[];
  violations: Violation[];
}

/**
 * Highest normal form (up to BCNF) and every violation, each with its FD and a reason.
 * - 1NF uses sample rows (if any) to look for lists and repeating groups.
 * - 2NF is checked exactly: for every proper subset S of every candidate key,
 *   any non-prime attribute in S⁺ is partially dependent (this also catches implied FDs).
 * - 3NF and BCNF are checked on the given FDs (split to one attribute on the right),
 *   which is sufficient for the relation the FDs are declared on.
 */
export function checkNF(rel: Relation): Traced<NFReport> {
  validateRelation(rel);
  const { steps, push } = stepper("nf");
  const keys = candidateKeys(rel).result;
  const prime = primeAttributes(rel, keys);
  const primeSet = new Set(prime);
  const info: KeyInfo = { keys, prime: primeSet };
  const nonPrime = rel.attrs.filter((a) => !primeSet.has(a));
  const violations: Violation[] = [];

  push({
    kind: "info",
    title: "Find the keys first",
    reason:
      `Candidate key${keys.length === 1 ? "" : "s"}: ${keys.map(fmtSet).join(", ")}. ` +
      `Prime attributes (in some key): ${fmtSet(prime)}. Non-prime: ${fmtSet(nonPrime)}.`,
    highlight: { attrs: prime, tone: "key" },
  });

  // ---- 1NF
  const v1: Violation[] = [];
  if (rel.rows && rel.rows.length > 0) {
    const r = check1NF(rel.rows, rel.attrs);
    const byAttr = new Map<Attr, number[]>();
    r.nonAtomic.forEach((c) => byAttr.set(c.attr, [...(byAttr.get(c.attr) ?? []), c.row]));
    for (const [attr, rows] of byAttr) {
      v1.push({
        nf: "1NF",
        kind: "non-atomic",
        attrs: [attr],
        rows,
        reason: `${attr} holds a list in ${rows.length} row${rows.length === 1 ? "" : "s"} (e.g. "${rel.rows[rows[0]][attr]}"). 1NF needs exactly one value per cell.`,
      });
    }
    for (const g of r.repeatingGroups) {
      v1.push({
        nf: "1NF",
        kind: "repeating-group",
        attrs: g.attrs,
        reason: `${fmtList(g.attrs)} are a repeating group: the same kind of fact (${g.stem}) spread over numbered columns. 1NF needs one column per kind of fact.`,
      });
    }
  }
  for (const v of v1)
    push({
      kind: "violation",
      title: "Breaks 1NF",
      reason: v.reason,
      highlight: { attrs: v.attrs, rows: v.rows, tone: "violation" },
    });
  violations.push(...v1);
  if (v1.length === 0)
    push({
      kind: "info",
      title: "1NF ✓",
      reason:
        "Every cell holds a single value and there are no numbered repeating columns, so the table is in 1NF.",
      highlight: { tone: "fixed" },
    });

  // ---- 2NF: exact check over proper subsets of each candidate key.
  const v2: Violation[] = [];
  const seenPartial = new Set<string>();
  for (const key of keys) {
    for (let size = 1; size < key.length; size++) {
      for (const S of combinations(key, size)) {
        const c = closureSet(S, rel.fds);
        const dependents = nonPrime.filter((a) => c.has(a) && !S.includes(a));
        // Report only the smallest subsets: skip if a smaller subset already explains it.
        const fresh = dependents.filter((a) => !seenPartial.has(a));
        if (fresh.length === 0) continue;
        fresh.forEach((a) => seenPartial.add(a));
        const fd: FD = { lhs: S, rhs: fresh };
        v2.push({
          nf: "2NF",
          kind: "partial",
          fd,
          attrs: [...S, ...fresh],
          reason: `${fmtFD(fd)} is a partial dependency: ${fmtSet(S)} is only part of the key ${fmtSet(key)}, yet it alone decides ${fmtList(fresh)}.`,
        });
      }
    }
  }
  for (const v of v2)
    push({
      kind: "violation",
      title: `Partial: ${fmtFD(v.fd!)}`,
      reason: v.reason,
      highlight: { attrs: v.attrs, fds: [fdId(v.fd!)], tone: "partial" },
    });
  violations.push(...v2);
  if (v2.length === 0)
    push({
      kind: "info",
      title: "No partial dependencies",
      reason: keys.every((k) => k.length === 1)
        ? "Every candidate key is a single attribute, so nothing can depend on just part of a key."
        : "No non-prime attribute is decided by only part of a candidate key.",
      highlight: { tone: "fixed" },
    });

  // ---- 3NF and BCNF on the given FDs (one RHS attribute at a time).
  const v3: Violation[] = [];
  const vb: Violation[] = [];
  for (const fd of rel.fds) {
    const cls = classifyFD(fd, rel, info);
    if (cls.kind === "trivial" || cls.kind === "full" || cls.kind === "partial") {
      // Partial dependencies were reported exactly above. They break BCNF too,
      // but they are already listed, so we don't repeat them.
      continue;
    }
    if (cls.kind === "transitive") {
      const v: Violation = {
        nf: "3NF",
        kind: "transitive",
        fd: { lhs: fd.lhs, rhs: cls.attrs },
        attrs: [...fd.lhs, ...cls.attrs],
        reason: cls.reason,
      };
      v3.push(v);
      push({
        kind: "violation",
        title: `Transitive: ${fmtFD(v.fd!)}`,
        reason: cls.reason,
        highlight: { attrs: v.attrs, fds: [fdId(fd)], tone: "transitive" },
      });
    }
    // Prime RHS attributes with a non-superkey determinant: allowed in 3NF, not BCNF.
    const primeRhs = fd.rhs.filter((a) => !fd.lhs.includes(a) && primeSet.has(a));
    if (primeRhs.length > 0) {
      const sub: FD = { lhs: fd.lhs, rhs: primeRhs };
      const reason = `${fmtFD(sub)}: ${fmtSet(fd.lhs)} is not a superkey, yet it determines ${fmtList(primeRhs)}. 3NF allows this because ${fmtList(primeRhs)} ${primeRhs.length === 1 ? "is" : "are"} prime; BCNF does not — in BCNF every determinant must be a superkey.`;
      vb.push({
        nf: "BCNF",
        kind: "non-key-determinant",
        fd: sub,
        attrs: [...fd.lhs, ...primeRhs],
        reason,
      });
      push({
        kind: "violation",
        title: `Breaks BCNF: ${fmtFD(sub)}`,
        reason,
        highlight: { attrs: [...fd.lhs, ...primeRhs], fds: [fdId(fd)], tone: "violation" },
      });
    }
  }
  violations.push(...v3, ...vb);

  const highest: NormalForm =
    v1.length > 0
      ? "UNF"
      : v2.length > 0
        ? "1NF"
        : v3.length > 0
          ? "2NF"
          : vb.length > 0
            ? "3NF"
            : "BCNF";

  const summary: Record<NormalForm, string> = {
    UNF: "Some cells hold lists or columns repeat, so the table is not yet in 1NF.",
    "1NF":
      "It is in 1NF, but a non-prime attribute depends on only part of a key, so it is not in 2NF.",
    "2NF":
      "It is in 2NF, but a non-prime attribute depends on a non-key (transitively), so it is not in 3NF.",
    "3NF": "It is in 3NF, but some determinant is not a superkey, so it is not in BCNF.",
    BCNF: "Every non-trivial dependency's left side is a superkey, so the table is in BCNF.",
  };
  push({
    kind: highest === "BCNF" ? "info" : "violation",
    title: `Highest normal form: ${highest}`,
    reason: summary[highest],
    highlight: { tone: highest === "BCNF" ? "fixed" : "violation" },
  });

  return { result: { highest, keys, prime: inOrder(prime, rel.attrs), violations }, steps };
}

/* ------------------------------------------------------------------ */
/* Full functional dependency                                           */
/* ------------------------------------------------------------------ */

export interface FullnessCheck {
  full: boolean;
  /** A smaller part of the left side that already determines the right side. */
  smaller?: Attr[];
  reason: string;
}

/** X → Y is full when no proper subset of X already determines Y. */
export function isFullDependency(fd: FD, fds: FD[]): FullnessCheck {
  const rhs = fd.rhs.filter((a) => !fd.lhs.includes(a));
  for (let size = 0; size < fd.lhs.length; size++) {
    for (const S of combinations(fd.lhs, size)) {
      const c = closureSet(S, fds);
      if (rhs.every((a) => c.has(a))) {
        return {
          full: false,
          smaller: S,
          reason:
            S.length === 0
              ? `${fmtList(rhs)} needs nothing at all on the left, so ${fmtFD(fd)} is not full.`
              : `${fmtSet(S)} alone already determines ${fmtList(rhs)}, so the rest of ${fmtSet(fd.lhs)} is not needed — ${fmtFD(fd)} is not a full dependency.`,
        };
      }
    }
  }
  return {
    full: true,
    reason:
      fd.lhs.length === 1
        ? `${fmtFD(fd)} has a single attribute on the left, so it is automatically full.`
        : `No smaller part of ${fmtSet(fd.lhs)} determines ${fmtList(rhs)} — every attribute on the left is needed, so ${fmtFD(fd)} is full.`,
  };
}
