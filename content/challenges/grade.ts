/**
 * Grading for the challenge bank. Every expected answer is computed by the engine;
 * nothing here is hard-coded. Pure TypeScript, so it is unit-tested directly.
 */
import { presetById } from "@/datasets/detectorPresets";
import { getDataset } from "@/datasets/registry";
import { closure, equivalent, implies } from "@/engine/closure";
import { chase } from "@/engine/chase";
import {
  decompose2NF,
  decomposeBCNF,
  synthesize3NF,
  type Decomposition,
  type NamingOptions,
} from "@/engine/decompose";
import { candidateKeys, isSuperkey } from "@/engine/keys";
import { minimalCover } from "@/engine/minimalCover";
import { decompose4NF, highestNormalForm, restrictMVD, type FullNormalForm } from "@/engine/mvd";
import { checkNF, classifyFD } from "@/engine/normalForms";
import { parseFDs, parseMVDs } from "@/engine/parse";
import { isDependencyPreserving } from "@/engine/preservation";
import { MAX_PROJECT_ATTRS, projectFDs } from "@/engine/project";
import type { Attr, FD, MVD, Relation, Traced } from "@/engine/types";
import { fmtFD, fmtList, fmtSet } from "@/engine/util";
import type { Challenge, NFTarget, Part, Task } from "./data";

export interface Feedback {
  correct: boolean;
  /** One line: what was right or wrong. */
  summary: string;
  /** Details, e.g. the missing attributes or the table that breaks the target. */
  details: string[];
}

const parseOrThrow = (text: string): FD[] => {
  const p = parseFDs(text);
  if (!p.ok) throw new Error(p.error.message);
  return p.fds;
};

/** The relation a challenge is about. */
export function challengeRelation(c: Challenge): Relation {
  if ("dataset" in c.source) return getDataset(c.source.dataset);
  const r = c.source.relation;
  const mvds = r.mvds ? parseMVDs(r.mvds) : null;
  if (mvds && !mvds.ok) throw new Error(mvds.error.message);
  return {
    name: r.name,
    attrs: r.attrs,
    fds: r.fds.trim() ? parseOrThrow(r.fds) : [],
    ...(mvds?.ok ? { mvds: mvds.mvds } : {}),
  };
}

const fdOf = (task: Task): FD => {
  if (task.kind !== "implies" && task.kind !== "classify") throw new Error("no FD");
  return parseOrThrow(task.fd)[0];
};

const sameSet = (a: Attr[], b: Attr[]) => a.length === b.length && a.every((x) => b.includes(x));
const inOrderOf = (attrs: Attr[], rel: Relation) => rel.attrs.filter((a) => attrs.includes(a));

/* ------------------------------------------------------------------ */
/* Normal forms                                                         */
/* ------------------------------------------------------------------ */

export const NF_ORDER: FullNormalForm[] = ["UNF", "1NF", "2NF", "3NF", "BCNF", "4NF", "5NF"];
const hasBeyondBCNF = (rel: Relation) => !!(rel.mvds?.length || rel.jds?.length);

/** Highest normal form, up to BCNF — or up to 5NF when the table declares MVDs or JDs. */
export function highestNF(rel: Relation): FullNormalForm {
  return hasBeyondBCNF(rel) ? highestNormalForm(rel).highest : checkNF(rel).result.highest;
}

/** Answer options for a normal-form question. */
export function nfOptions(rel: Relation): FullNormalForm[] {
  return NF_ORDER.slice(0, hasBeyondBCNF(rel) ? 7 : 5);
}

/** A sub-table of `rel` with its projected FDs and the MVDs restricted to it. */
export function subTable(rel: Relation, name: string, attrs: Attr[]): Relation {
  return {
    name,
    attrs,
    fds: projectFDs(rel.fds, attrs),
    mvds: (rel.mvds ?? []).map((m) => restrictMVD(m, attrs)).filter((m): m is MVD => !!m),
  };
}

/* ------------------------------------------------------------------ */
/* Engine answers                                                       */
/* ------------------------------------------------------------------ */

const namingFor = (c: Challenge): NamingOptions & { keyName?: string } =>
  c.naming ?? ("dataset" in c.source ? presetById.get(c.source.dataset)?.naming : undefined) ?? {};

/** The engine's decomposition for a decompose challenge (its worked solution). */
export function engineDecomposition(c: Challenge, target: NFTarget): Traced<Decomposition> {
  const rel = challengeRelation(c);
  const naming = namingFor(c);
  if (target === "2NF") return decompose2NF(rel, naming);
  if (target === "3NF") return synthesize3NF(rel, naming);
  if (target === "BCNF") return decomposeBCNF(rel, naming);
  return decompose4NF(rel, naming);
}

/** The engine's answer, written the way a learner would enter it (used by tests and "Show answer"). */
export function engineAnswer(c: Challenge): Answer {
  const rel = challengeRelation(c);
  const t = c.task;
  switch (t.kind) {
    case "closure":
      return { kind: t.kind, attrs: inOrderOf([...closure(t.x, rel.fds).result], rel) };
    case "keys":
      return { kind: t.kind, keys: candidateKeys(rel).result };
    case "superkey":
      return { kind: t.kind, yes: isSuperkey(t.x, rel) };
    case "implies":
      return { kind: t.kind, yes: implies(rel.fds, fdOf(t)) };
    case "classify":
      return { kind: t.kind, choice: classifyFD(fdOf(t), rel).kind };
    case "nf":
      return { kind: t.kind, choice: highestNF(rel) };
    case "cover":
      return { kind: t.kind, text: minimalCover(rel.fds).result.map(fmtFD).join("\n") };
    case "decompose":
      return {
        kind: t.kind,
        text: engineDecomposition(c, t.target)
          .result.relations.map((r) => `${r.name}(${r.attrs.join(", ")})`)
          .join("\n"),
      };
    case "lossless":
      return { kind: t.kind, yes: chase(rel, t.parts).result.lossless };
    case "preserving":
      return {
        kind: t.kind,
        yes: isDependencyPreserving(
          rel,
          t.parts.map((p) => p.attrs),
        ).result.preserved,
      };
  }
}

/* ------------------------------------------------------------------ */
/* Answers and grading                                                  */
/* ------------------------------------------------------------------ */

export type Answer =
  | { kind: "closure"; attrs: Attr[] }
  | { kind: "keys"; keys: Attr[][] }
  | { kind: "superkey" | "implies" | "lossless" | "preserving"; yes: boolean }
  | { kind: "classify"; choice: string }
  | { kind: "nf"; choice: string }
  | { kind: "cover" | "decompose"; text: string };

export const classifyOptions = [
  { value: "full", label: "Full (the left side is a key)" },
  { value: "partial", label: "Partial (part of a key decides a non-prime column)" },
  { value: "transitive", label: "Transitive (a non-key decides a non-prime column)" },
  { value: "non-key-determinant", label: "Non-key determinant (decides only prime columns)" },
  { value: "trivial", label: "Trivial" },
];

const yesNo = (b: boolean) => (b ? "Yes" : "No");

/** Parses "Name(A, B, C)" or "A, B, C" lines into tables. */
export function parseTables(
  text: string,
  rel: Relation,
): { ok: true; parts: Part[] } | { ok: false; error: string } {
  const parts: Part[] = [];
  const lines = text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { ok: false, error: "Write at least one table, one per line." };
  for (const [i, line] of lines.entries()) {
    // "Name(A, B)" or just "A, B" (then the table gets a default name).
    const m = /^(?:([A-Za-z_]\w*)\s*\(([^()]*)\)|([^()]*))$/.exec(line);
    if (!m) return { ok: false, error: `Line ${i + 1}: write it like Orders(OrderID, OrderDate).` };
    const attrs = (m[2] ?? m[3])
      .split(/[,\s]+/)
      .map((a) => a.trim())
      .filter(Boolean);
    const unknown = attrs.filter((a) => !rel.attrs.includes(a));
    if (unknown.length)
      return {
        ok: false,
        error: `Line ${i + 1}: ${fmtList(unknown)} ${unknown.length === 1 ? "isn't a column" : "aren't columns"} of ${rel.name}.`,
      };
    if (!attrs.length) return { ok: false, error: `Line ${i + 1} has no columns.` };
    if (attrs.length > MAX_PROJECT_ATTRS)
      return {
        ok: false,
        error: `Line ${i + 1} has ${attrs.length} columns; tables here can have up to ${MAX_PROJECT_ATTRS}.`,
      };
    parts.push({ name: m[1] ?? `Table${i + 1}`, attrs: [...new Set(attrs)] });
  }
  return { ok: true, parts };
}

/** True when G has one column on each right side, no extra left-side column and no redundant rule. */
function minimalityProblems(g: FD[]): string[] {
  const out: string[] = [];
  for (const fd of g)
    if (fd.rhs.length !== 1) out.push(`${fmtFD(fd)} has more than one column on the right.`);
  g.forEach((fd, i) => {
    for (const a of fd.lhs) {
      if (fd.lhs.length < 2) continue;
      const smaller = { lhs: fd.lhs.filter((x) => x !== a), rhs: fd.rhs };
      if (implies(g, smaller)) out.push(`In ${fmtFD(fd)}, ${a} is extra on the left side.`);
    }
    const rest = g.filter((_, j) => j !== i);
    if (implies(rest, fd)) out.push(`${fmtFD(fd)} is redundant: the other rules already imply it.`);
  });
  return out;
}

export function grade(c: Challenge, answer: Answer): Feedback {
  const rel = challengeRelation(c);
  const expected = engineAnswer(c);
  const t = c.task;

  if (answer.kind === "closure" && expected.kind === "closure") {
    const missing = expected.attrs.filter((a) => !answer.attrs.includes(a));
    const extra = answer.attrs.filter((a) => !expected.attrs.includes(a));
    const ok = !missing.length && !extra.length;
    return {
      correct: ok,
      summary: ok
        ? `Right: ${fmtSet(t.kind === "closure" ? t.x : [])}⁺ = ${fmtSet(expected.attrs)}.`
        : "Not quite.",
      details: [
        ...(missing.length ? [`Missing: ${fmtList(missing)} — some rule still adds them.`] : []),
        ...(extra.length ? [`Not in the closure: ${fmtList(extra)}.`] : []),
      ],
    };
  }

  if (answer.kind === "keys" && expected.kind === "keys") {
    const missing = expected.keys.filter((k) => !answer.keys.some((a) => sameSet(a, k)));
    const wrong = answer.keys.filter((a) => !expected.keys.some((k) => sameSet(a, k)));
    const ok = !missing.length && !wrong.length;
    return {
      correct: ok,
      summary: ok
        ? `Right: ${expected.keys.map(fmtSet).join(" and ")}.`
        : `Not quite — there ${expected.keys.length === 1 ? "is 1 candidate key" : `are ${expected.keys.length} candidate keys`}.`,
      details: [
        ...wrong.map((k) =>
          isSuperkey(k, rel)
            ? `${fmtSet(k)} is a superkey, but not minimal — drop a column.`
            : `${fmtSet(k)} is not a superkey: its closure misses some columns.`,
        ),
        ...(missing.length
          ? [`${missing.length} key${missing.length === 1 ? "" : "s"} still to find.`]
          : []),
      ],
    };
  }

  if ("yes" in answer && "yes" in expected) {
    const ok = answer.yes === expected.yes;
    const why: Record<string, string> = {
      superkey: expected.yes
        ? "Its closure contains every column."
        : "Its closure misses some columns.",
      implies: expected.yes
        ? "The closure of the left side contains the right side."
        : "The closure of the left side does not contain the right side.",
      lossless: expected.yes
        ? "The chase ends with a row of all a's."
        : "The chase never produces a row of all a's — joining can invent rows.",
      preserving: expected.yes
        ? "Every original rule still follows from the rules inside the tables."
        : `Lost: ${isDependencyPreserving(
            rel,
            t.kind === "preserving" ? t.parts.map((p) => p.attrs) : [],
          )
            .result.lost.map(fmtFD)
            .join("; ")}.`,
    };
    return {
      correct: ok,
      summary: `${ok ? "Right" : "Not quite"} — the answer is ${yesNo(expected.yes)}.`,
      details: [why[t.kind] ?? ""],
    };
  }

  if (answer.kind === "classify" && expected.kind === "classify") {
    const ok = answer.choice === expected.choice;
    return {
      correct: ok,
      summary: ok ? "Right." : "Not quite.",
      details: [classifyFD(fdOf(t), rel).reason],
    };
  }

  if (answer.kind === "nf" && expected.kind === "nf") {
    const ok = answer.choice === expected.choice;
    return {
      correct: ok,
      summary: `${ok ? "Right" : "Not quite"} — ${rel.name} is in ${expected.choice}.`,
      details: ok ? [] : ["Open the worked solution to see each violation and the rule it breaks."],
    };
  }

  if (answer.kind === "cover") {
    const p = parseFDs(answer.text);
    if (!p.ok)
      return { correct: false, summary: "Can't read that yet.", details: [p.error.message] };
    if (!p.fds.length) return { correct: false, summary: "Write at least one rule.", details: [] };
    const unknown = [...new Set(p.fds.flatMap((f) => [...f.lhs, ...f.rhs]))].filter(
      (a) => !rel.attrs.includes(a),
    );
    if (unknown.length)
      return { correct: false, summary: `Unknown columns: ${fmtList(unknown)}.`, details: [] };
    const same = equivalent(rel.fds, p.fds);
    const problems = minimalityProblems(p.fds);
    const missing = rel.fds.filter((f) => !implies(p.fds, f));
    const extra = p.fds.filter((f) => !implies(rel.fds, f));
    const ok = same && !problems.length;
    return {
      correct: ok,
      summary: ok
        ? "Right: equivalent to the original rules, and minimal."
        : !same
          ? "These rules don't say the same as the original ones."
          : "Equivalent, but not minimal yet.",
      details: [
        ...missing.map((f) => `Can't derive ${fmtFD(f)} from your rules.`),
        ...extra.map((f) => `${fmtFD(f)} doesn't follow from the original rules.`),
        ...problems,
      ],
    };
  }

  if (answer.kind === "decompose" && t.kind === "decompose") {
    const parsed = parseTables(answer.text, rel);
    if (!parsed.ok)
      return { correct: false, summary: "Can't read that yet.", details: [parsed.error] };
    const parts = parsed.parts;
    const details: string[] = [];
    const uncovered = rel.attrs.filter((a) => !parts.some((p) => p.attrs.includes(a)));
    if (uncovered.length) details.push(`No table has ${fmtList(uncovered)}.`);
    const lossless = !uncovered.length && chase(rel, parts).result.lossless;
    if (!uncovered.length && !lossless)
      details.push(
        "The split is lossy: joining the tables can invent rows (the chase finds no all-a row).",
      );
    const want = NF_ORDER.indexOf(t.target);
    for (const p of parts) {
      const sub = subTable(rel, p.name, p.attrs);
      // 4NF needs the MVD-aware check; up to BCNF the FD check is enough.
      const reached =
        t.target === "4NF" ? highestNormalForm(sub).highest : checkNF(sub).result.highest;
      if (NF_ORDER.indexOf(reached) < want)
        details.push(`${p.name}(${p.attrs.join(", ")}) is only in ${reached}, not ${t.target}.`);
    }
    const lost = uncovered.length
      ? []
      : isDependencyPreserving(
          rel,
          parts.map((p) => p.attrs),
        ).result.lost;
    if (t.target === "3NF" && lost.length)
      details.push(
        `3NF can always keep every rule, but this split loses ${lost.map(fmtFD).join("; ")}.`,
      );
    const ok = details.length === 0;
    if (ok && lost.length)
      details.push(
        `Note: this split loses ${lost.map(fmtFD).join("; ")} — the usual price of ${t.target}.`,
      );
    return {
      correct: ok,
      summary: ok
        ? `Right: ${parts.length} tables, all in ${t.target}, and the split is lossless.`
        : "Not quite.",
      details,
    };
  }

  return { correct: false, summary: "That answer doesn't fit this question.", details: [] };
}

/** Short text of the engine's answer, shown with the worked solution. */
export function answerText(c: Challenge): string {
  const a = engineAnswer(c);
  switch (a.kind) {
    case "closure":
      return fmtSet(a.attrs);
    case "keys":
      return a.keys.map(fmtSet).join(", ");
    case "classify":
      return classifyOptions.find((o) => o.value === a.choice)?.label ?? a.choice;
    case "nf":
      return a.choice;
    case "cover":
    case "decompose":
      return a.text;
    default:
      return yesNo(a.yes);
  }
}
