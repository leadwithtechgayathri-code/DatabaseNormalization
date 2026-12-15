import { closureSet } from "./closure";
import type { Attr, FD, Relation, Traced } from "./types";
import { fmtFD, fmtSet, stepper, validateRelation } from "./util";

export interface PreservationResult {
  preserved: boolean;
  /** FDs of the original relation that no longer follow from the parts' own FDs. */
  lost: FD[];
}

/**
 * Dependency preservation, by the standard closure test (no projection needed):
 * for each FD X → Y, grow Z = X by repeatedly adding ((Z ∩ Ri)⁺ ∩ Ri) for every part Ri.
 * The FD is preserved when Y ⊆ Z, i.e. it can be enforced by checking the parts separately.
 */
export function isDependencyPreserving(rel: Relation, parts: Attr[][]): Traced<PreservationResult> {
  validateRelation(rel);
  const { steps, push } = stepper("pres");
  const lost: FD[] = [];

  for (const fd of rel.fds) {
    const Z = new Set(fd.lhs);
    let grew = true;
    while (grew) {
      grew = false;
      for (const R of parts) {
        const inR = [...Z].filter((a) => R.includes(a));
        for (const a of closureSet(inR, rel.fds))
          if (R.includes(a) && !Z.has(a)) {
            Z.add(a);
            grew = true;
          }
      }
    }
    const ok = fd.rhs.every((a) => Z.has(a));
    if (!ok) lost.push(fd);
    push({
      kind: ok ? "info" : "violation",
      title: ok ? `${fmtFD(fd)} is preserved` : `${fmtFD(fd)} is lost`,
      reason: ok
        ? `Using only the new tables, ${fmtSet(fd.lhs)} still reaches ${fmtSet(fd.rhs)}, so the rule can be checked table by table.`
        : `No new table holds ${fmtSet([...fd.lhs, ...fd.rhs])} together, and the tables' own rules can't rebuild it: ` +
          `from ${fmtSet(fd.lhs)} they only reach ${fmtSet(Z)}. Enforcing this rule would need a join.`,
      highlight: { attrs: [...fd.lhs, ...fd.rhs], tone: ok ? "fixed" : "violation" },
    });
  }

  push({
    kind: lost.length ? "violation" : "info",
    title: lost.length
      ? `Lost ${lost.length} dependenc${lost.length === 1 ? "y" : "ies"}`
      : "All dependencies preserved",
    reason: lost.length
      ? `These rules can no longer be enforced inside a single table: ${lost.map(fmtFD).join("; ")}.`
      : "Every original rule can still be enforced by checking each new table on its own.",
    highlight: { tone: lost.length ? "violation" : "fixed" },
  });

  return { result: { preserved: lost.length === 0, lost }, steps };
}
