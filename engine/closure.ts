import type { Attr, FD, Traced } from "./types";
import { fdId, fmtFD, fmtList, fmtSet, isSubset, stepper } from "./util";

export interface ClosureSnapshot {
  closure: Attr[];
  added: Attr[];
}

/**
 * Attribute closure X⁺: every attribute that X determines under `fds`.
 * Repeatedly applies any FD whose left side is already inside the set,
 * until a full pass adds nothing new.
 */
export function closure(attrs: Attr[], fds: FD[]): Traced<Attr[]> {
  const { steps, push } = stepper("closure");
  const result: Attr[] = [...new Set(attrs)];
  const have = new Set(result);
  const start = fmtSet(result);

  push({
    kind: "info",
    title: `Start with ${start}`,
    reason: `${start} always determines itself, so the closure starts as ${start}.`,
    highlight: { attrs: [...result], tone: "info" },
    snapshot: { closure: [...result], added: [] } satisfies ClosureSnapshot,
  });

  let pass = 0;
  let changed = true;
  while (changed) {
    changed = false;
    pass++;
    for (const fd of fds) {
      if (!isSubset(fd.lhs, have)) continue;
      const added = fd.rhs.filter((a) => !have.has(a));
      if (added.length === 0) continue;
      for (const a of added) {
        have.add(a);
        result.push(a);
      }
      changed = true;
      push({
        kind: "apply-fd",
        title: `Apply ${fmtFD(fd)}`,
        reason: `We already have ${fmtList(fd.lhs)}, so ${fmtFD(fd)} lets us add ${fmtList(added)}.`,
        highlight: { attrs: added, fds: [fdId(fd)], tone: "info" },
        snapshot: { closure: [...result], added } satisfies ClosureSnapshot,
      });
    }
  }

  push({
    kind: "no-change",
    title: `Done: ${start}⁺ = ${fmtSet(result)}`,
    reason:
      pass === 1
        ? `No dependency's left side is inside ${start} (or it adds nothing new), so the closure is just ${start}.`
        : `A full pass over every dependency added nothing new, so we stop. ${start}⁺ = ${fmtSet(result)}.`,
    highlight: { attrs: [...result], tone: "fixed" },
    snapshot: { closure: [...result], added: [] } satisfies ClosureSnapshot,
  });

  return { result, steps };
}

/** Closure as a Set, without building a trace (fast path for other algorithms). */
export function closureSet(attrs: Iterable<Attr>, fds: FD[]): Set<Attr> {
  const have = new Set(attrs);
  let changed = true;
  while (changed) {
    changed = false;
    for (const fd of fds) {
      if (!isSubset(fd.lhs, have)) continue;
      for (const a of fd.rhs)
        if (!have.has(a)) {
          have.add(a);
          changed = true;
        }
    }
  }
  return have;
}

/** Does the FD set imply `fd`? True when fd.rhs ⊆ (fd.lhs)⁺. */
export function implies(fds: FD[], fd: FD): boolean {
  const c = closureSet(fd.lhs, fds);
  return fd.rhs.every((a) => c.has(a));
}

/** Are two FD sets equivalent (each implies every FD of the other)? */
export function equivalent(f: FD[], g: FD[]): boolean {
  return g.every((fd) => implies(f, fd)) && f.every((fd) => implies(g, fd));
}
