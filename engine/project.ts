import { closureSet } from "./closure";
import { combinations } from "./keys";
import { minimalCover } from "./minimalCover";
import { EngineValidationError, type Attr, type FD } from "./types";
import { inOrder } from "./util";

/**
 * Largest sub-schema projectFDs accepts. Projection looks at every subset of the
 * sub-schema (2^n of them), so it is capped to keep the browser responsive.
 * Supersets of a key found so far are skipped, which makes typical tables far cheaper.
 */
export const MAX_PROJECT_ATTRS = 16;

/**
 * The FDs that hold on a sub-schema `attrs` of a relation with FDs `fds`:
 * for every subset X of attrs, X → (X⁺ ∩ attrs) − X, then reduced to a minimal cover
 * (one attribute on each right side). Attributes are kept in the order of `attrs`.
 */
export function projectFDs(fds: FD[], attrs: Attr[]): FD[] {
  if (attrs.length > MAX_PROJECT_ATTRS)
    throw new EngineValidationError(
      `Projecting dependencies onto ${attrs.length} attributes is too slow to do in the browser ` +
        `(the limit is ${MAX_PROJECT_ATTRS}). Split the table into smaller parts first.`,
    );
  const S = new Set(attrs);
  const out: FD[] = [];
  const keys: Set<Attr>[] = [];

  for (let size = 1; size <= attrs.length; size++) {
    for (const X of combinations(attrs, size)) {
      if (keys.some((k) => [...k].every((a) => X.includes(a)))) continue;
      const plus = closureSet(X, fds);
      const rhs = attrs.filter((a) => plus.has(a) && !X.includes(a));
      if (rhs.length) out.push({ lhs: X, rhs });
      if (attrs.every((a) => plus.has(a))) keys.push(new Set(X));
    }
  }

  return minimalCover(out).result.map((fd) => ({
    lhs: inOrder(fd.lhs, attrs),
    rhs: fd.rhs.filter((a) => S.has(a)),
  }));
}
