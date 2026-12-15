import type { Cell, FD, Row } from "./types";
import { fmtFD, fmtList } from "./util";

export interface FDDataCheck {
  /** True when no two rows contradict the FD. (The data can't *prove* it.) */
  consistent: boolean;
  /** Two rows that agree on the left side but differ on the right side. */
  counterExample?: [number, number];
  /** Right-side attributes that differ in the counter-example. */
  differing?: string[];
  reason: string;
}

const show = (v: Cell | undefined) => (v === null || v === undefined ? "∅" : String(v));

/**
 * Tests a guessed FD against sample rows. Rows that agree on X but disagree on Y
 * disprove X → Y. If none do, the FD is only *consistent* with this data —
 * whether it really holds is a business rule, not something data can prove.
 */
export function checkFDOnRows(fd: FD, rows: Row[]): FDDataCheck {
  const seen = new Map<string, number>();
  for (let i = 0; i < rows.length; i++) {
    const k = fd.lhs.map((a) => show(rows[i][a])).join("\u0000");
    const j = seen.get(k);
    if (j === undefined) {
      seen.set(k, i);
      continue;
    }
    const differing = fd.rhs.filter((b) => show(rows[i][b]) !== show(rows[j][b]));
    if (differing.length > 0) {
      const lhsVals = fd.lhs.map((a) => `${a} = ${show(rows[i][a])}`).join(", ");
      const d = differing[0];
      return {
        consistent: false,
        counterExample: [j, i],
        differing,
        reason: `Rows ${j + 1} and ${i + 1} both have ${lhsVals}, but different ${d} (${show(rows[j][d])} vs ${show(rows[i][d])}). Knowing ${fmtList(fd.lhs)} does not tell you exactly one ${fmtList(differing)}, so ${fmtFD(fd)} is false.`,
      };
    }
  }
  const groups = rows.length - seen.size;
  return {
    consistent: true,
    reason:
      `No two rows contradict ${fmtFD(fd)}` +
      (groups === 0
        ? ` — but every ${fmtList(fd.lhs)} value appears only once here, so these rows give almost no evidence.`
        : `.`) +
      ` That only means the data doesn't disprove it; whether it truly holds is a business rule.`,
  };
}
