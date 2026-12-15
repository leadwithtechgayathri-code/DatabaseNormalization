import { closureSet, implies } from "./closure";
import type { FD, Traced } from "./types";
import { fmtFD, fmtSet, stepper } from "./util";

const key = (fd: FD) => `${[...fd.lhs].sort().join(",")}>${fd.rhs.join(",")}`;

/**
 * Minimal (canonical) cover, in three passes:
 * 1. one attribute on every right side,
 * 2. remove extraneous left-side attributes,
 * 3. remove redundant FDs.
 * Each removal is a step with its reason. The result has single-attribute right sides;
 * `combineByLhs` regroups it for display.
 */
export function minimalCover(fds: FD[]): Traced<FD[]> {
  const { steps, push } = stepper("cover");

  // 1. Singleton right sides (dropping trivial parts and duplicates).
  let F: FD[] = [];
  const seen = new Set<string>();
  for (const fd of fds)
    for (const b of fd.rhs) {
      if (fd.lhs.includes(b)) continue;
      const one = { lhs: [...fd.lhs], rhs: [b] };
      if (seen.has(key(one))) continue;
      seen.add(key(one));
      F.push(one);
    }
  push({
    kind: "info",
    title: "Step 1: one attribute on each right side",
    reason: `Split every dependency so its right side has a single attribute (decomposition rule). Trivial parts and duplicates are dropped. We now have ${F.length}: ${F.map(fmtFD).join("; ") || "none"}.`,
    snapshot: { fds: F.map((f) => ({ ...f })) },
  });

  // 2. Extraneous left-side attributes.
  let removedLhs = 0;
  F = F.map((fd) => {
    let lhs = [...fd.lhs];
    for (const a of fd.lhs) {
      if (lhs.length === 1) break;
      const smaller = lhs.filter((x) => x !== a);
      if (closureSet(smaller, F).has(fd.rhs[0])) {
        removedLhs++;
        const before = { lhs, rhs: fd.rhs };
        lhs = smaller;
        push({
          kind: "merge",
          title: `Drop ${a} from ${fmtFD(before)}`,
          reason: `${fmtSet(smaller)}⁺ already contains ${fd.rhs[0]}, so ${a} is extraneous: ${fmtFD({ lhs: smaller, rhs: fd.rhs })} says the same thing with less.`,
          highlight: { attrs: [a], tone: "violation" },
        });
      }
    }
    return { lhs, rhs: fd.rhs };
  });
  // Shrinking may create duplicates.
  F = F.filter((fd, i) => F.findIndex((g) => key(g) === key(fd)) === i);
  if (removedLhs === 0)
    push({
      kind: "no-change",
      title: "Step 2: no extraneous left-side attributes",
      reason:
        "Every attribute on every left side is needed — removing any of them loses the dependency.",
    });

  // 3. Redundant FDs.
  let removedFDs = 0;
  for (const fd of [...F]) {
    const rest = F.filter((g) => g !== fd);
    if (implies(rest, fd)) {
      removedFDs++;
      F = rest;
      push({
        kind: "merge",
        title: `Remove ${fmtFD(fd)}`,
        reason: `The other dependencies already imply it: ${fmtSet(fd.lhs)}⁺ without it still contains ${fd.rhs[0]}. Keeping it would be redundant.`,
        highlight: { attrs: [...fd.lhs, ...fd.rhs], tone: "violation" },
      });
    }
  }
  if (removedFDs === 0)
    push({
      kind: "no-change",
      title: "Step 3: no redundant dependencies",
      reason: "No dependency follows from the others, so all of them stay.",
    });

  push({
    kind: "info",
    title: "Minimal cover",
    reason: `${F.length} dependenc${F.length === 1 ? "y" : "ies"}: ${combineByLhs(F).map(fmtFD).join("; ") || "none"}. This says exactly the same as the original set, with nothing extra.`,
    highlight: { tone: "fixed" },
    snapshot: { fds: F.map((f) => ({ ...f })) },
  });
  return { result: F, steps };
}

/** Regroup FDs with the same left side: A → B, A → C becomes A → B, C. */
export function combineByLhs(fds: FD[]): FD[] {
  const out: FD[] = [];
  for (const fd of fds) {
    const k = [...fd.lhs].sort().join(",");
    const hit = out.find((g) => [...g.lhs].sort().join(",") === k);
    if (hit) hit.rhs = [...new Set([...hit.rhs, ...fd.rhs])];
    else out.push({ lhs: [...fd.lhs], rhs: [...fd.rhs] });
  }
  return out;
}
