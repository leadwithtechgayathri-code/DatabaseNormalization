import { closure } from "./closure";
import type { Attr, FD, Traced } from "./types";
import { fmtFD, fmtSet, stepper } from "./util";

export type Rule =
  "given" | "reflexivity" | "augmentation" | "transitivity" | "union" | "decomposition";

export interface ProofLine {
  fd: FD;
  rule: Rule;
  /** Indexes of earlier lines this one uses. */
  from: number[];
}

/**
 * Derives X → Y from F with Armstrong's axioms (plus the derived union and
 * decomposition rules), following the closure computation and keeping only the
 * dependencies that are actually needed. Returns null if F does not imply X → Y.
 */
export function armstrongProof(fds: FD[], target: FD): Traced<ProofLine[] | null> {
  const { steps, push } = stepper("proof");
  const X = target.lhs;
  const cl = closure(X, fds);
  const reach = new Set(cl.result);
  const missing = target.rhs.filter((a) => !reach.has(a));
  if (missing.length > 0) {
    push({
      kind: "violation",
      title: `${fmtFD(target)} can't be derived`,
      reason: `${fmtSet(X)}⁺ = ${fmtSet(cl.result)} does not contain ${missing.join(", ")}, so no chain of axioms reaches it.`,
      highlight: { tone: "violation" },
    });
    return { result: null, steps };
  }

  // FDs the closure applied, in order; keep only those needed for the target.
  const applied: FD[] = [];
  for (const s of cl.steps)
    if (s.kind === "apply-fd") {
      const fd = fds.find((f) => s.title === `Apply ${fmtFD(f)}`);
      if (fd) applied.push(fd);
    }
  const needed = new Set<Attr>(target.rhs.filter((a) => !X.includes(a)));
  const keep: FD[] = [];
  for (let i = applied.length - 1; i >= 0; i--) {
    const fd = applied[i];
    if (fd.rhs.some((b) => needed.has(b))) {
      keep.unshift(fd);
      fd.rhs.forEach((b) => needed.delete(b));
      fd.lhs.filter((a) => !X.includes(a)).forEach((a) => needed.add(a));
    }
  }

  const lines: ProofLine[] = [];
  const add = (line: ProofLine, title: string, reason: string) => {
    lines.push(line);
    push({ kind: "apply-fd", title, reason, snapshot: { lines: lines.map((l) => ({ ...l })) } });
    return lines.length - 1;
  };

  let have = [...X];
  let cur = add(
    { fd: { lhs: X, rhs: X }, rule: "reflexivity", from: [] },
    `${fmtFD({ lhs: X, rhs: X })} (reflexivity)`,
    `Any set determines itself, so we start from ${fmtFD({ lhs: X, rhs: X })}.`,
  );

  for (const fd of keep) {
    const g = add(
      { fd, rule: "given", from: [] },
      `${fmtFD(fd)} (given)`,
      `We are told ${fmtFD(fd)}.`,
    );
    let toL = cur;
    if (!(fd.lhs.length === have.length && fd.lhs.every((a) => have.includes(a)))) {
      toL = add(
        { fd: { lhs: X, rhs: fd.lhs }, rule: "decomposition", from: [cur] },
        `${fmtFD({ lhs: X, rhs: fd.lhs })} (decomposition)`,
        `From ${fmtFD({ lhs: X, rhs: have })}, keep just the part we need: ${fd.lhs.join(", ")}.`,
      );
    }
    const t = add(
      { fd: { lhs: X, rhs: fd.rhs }, rule: "transitivity", from: [toL, g] },
      `${fmtFD({ lhs: X, rhs: fd.rhs })} (transitivity)`,
      `${fmtSet(X)} gives ${fmtSet(fd.lhs)}, and ${fmtSet(fd.lhs)} gives ${fmtSet(fd.rhs)} — so ${fmtSet(X)} gives ${fmtSet(fd.rhs)}.`,
    );
    have = [...new Set([...have, ...fd.rhs])];
    cur = add(
      { fd: { lhs: X, rhs: have }, rule: "union", from: [cur, t] },
      `${fmtFD({ lhs: X, rhs: have })} (union)`,
      `Combine what we had with the new attributes.`,
    );
  }

  const Y = target.rhs;
  if (!(Y.length === have.length && Y.every((a) => have.includes(a)))) {
    add(
      { fd: target, rule: "decomposition", from: [cur] },
      `${fmtFD(target)} (decomposition)`,
      `${fmtFD({ lhs: X, rhs: have })} includes ${Y.join(", ")}, so keep just that part. Proved!`,
    );
  } else {
    push({
      kind: "info",
      title: "Proved",
      reason: `The last line is exactly ${fmtFD(target)}.`,
      highlight: { tone: "fixed" },
    });
  }
  return { result: lines, steps };
}
