import { closureSet } from "./closure";
import { candidateKeys } from "./keys";
import type { Attr, Cell, FD, Relation, Row, Traced } from "./types";
import { fmtFD, fmtList, fmtSet, stepper, validateRelation } from "./util";

/** One "fact" the table stores, e.g. ProductID → ProductName, Category, UnitPrice. */
export interface FactGroup {
  fd: FD;
  /** Value of the determinant, e.g. "P2". */
  determinant: string;
  /** Row indexes that repeat this fact. */
  rows: number[];
}

export interface RedundancyReport {
  fd: FD;
  /** Facts stored in more than one row. */
  repeated: FactGroup[];
  /** Extra cells beyond one copy of each fact. */
  redundantCells: number;
}

export interface InsertionAnomaly {
  fd: FD;
  /** Key attributes we'd have to leave empty to store this fact on its own. */
  missingKeyAttrs: Attr[];
  reason: string;
}

export interface UpdateAnomaly {
  fd: FD;
  determinant: string;
  rows: number[];
  reason: string;
}

export interface DeletionAnomaly {
  fd: FD;
  determinant: string;
  row: number;
  reason: string;
}

export interface AnomalyReport {
  primaryKey: Attr[];
  redundancy: RedundancyReport[];
  totalRedundantCells: number;
  insertion: InsertionAnomaly[];
  update: UpdateAnomaly[];
  deletion: DeletionAnomaly[];
}

const show = (v: Cell) => (v === null ? "∅" : String(v));
const valueKey = (row: Row, attrs: Attr[]) => attrs.map((a) => show(row[a])).join(" | ");

/**
 * Finds insertion, update and deletion anomalies on sample rows, tied to the FDs
 * that cause them. Only FDs whose left side is NOT a superkey cause anomalies:
 * those facts are about something smaller than a row, so they get copied into many rows.
 * FDs with the same left side are combined (CustomerID → CustomerName, CustomerCity).
 */
export function detectAnomalies(
  rel: Relation,
  rows: Row[] = rel.rows ?? [],
): Traced<AnomalyReport> {
  validateRelation(rel);
  const { steps, push } = stepper("anomaly");
  const keys = candidateKeys(rel).result;
  const primaryKey = keys[0];

  // Combine FDs by identical left side, drop trivial parts, keep only non-superkey determinants.
  const byLhs = new Map<string, FD>();
  for (const fd of rel.fds) {
    const lhs = rel.attrs.filter((a) => fd.lhs.includes(a));
    const rhs = fd.rhs.filter((a) => !lhs.includes(a));
    if (rhs.length === 0) continue;
    const c = closureSet(lhs, rel.fds);
    if (rel.attrs.every((a) => c.has(a))) continue;
    const id = lhs.join(",");
    const prev = byLhs.get(id);
    byLhs.set(id, { lhs, rhs: rel.attrs.filter((a) => rhs.includes(a) || prev?.rhs.includes(a)) });
  }
  const facts = [...byLhs.values()];

  push({
    kind: "info",
    title: "Which facts are smaller than a row?",
    reason:
      facts.length === 0
        ? `Every dependency's left side is a key, so each fact is stored once per row — no anomalies.`
        : `The key is ${fmtSet(primaryKey)}. These dependencies describe something smaller than one row, so their facts get copied: ${facts.map(fmtFD).join("; ")}.`,
    highlight: { attrs: primaryKey, tone: "key" },
  });

  const redundancy: RedundancyReport[] = [];
  const update: UpdateAnomaly[] = [];
  const deletion: DeletionAnomaly[] = [];
  const insertion: InsertionAnomaly[] = [];

  for (const fd of facts) {
    // Group rows by the determinant's value (ignore rows where it is empty).
    const groups = new Map<string, number[]>();
    rows.forEach((row, i) => {
      if (fd.lhs.some((a) => row[a] === null || row[a] === undefined)) return;
      const k = valueKey(row, fd.lhs);
      groups.set(k, [...(groups.get(k) ?? []), i]);
    });

    const repeated: FactGroup[] = [];
    for (const [determinant, idx] of groups) {
      if (idx.length > 1) repeated.push({ fd, determinant, rows: idx });
    }
    const redundantCells = repeated.reduce((n, g) => n + (g.rows.length - 1) * fd.rhs.length, 0);
    redundancy.push({ fd, repeated, redundantCells });

    // Update: the most-repeated fact is the clearest example.
    const worst = [...repeated].sort((a, b) => b.rows.length - a.rows.length)[0];
    if (worst) {
      const u: UpdateAnomaly = {
        fd,
        determinant: worst.determinant,
        rows: worst.rows,
        reason: `The ${fmtList(fd.rhs)} of ${fmtList(fd.lhs)} = ${worst.determinant} is stored in ${worst.rows.length} rows. Changing it means updating all ${worst.rows.length}; miss one and the rows disagree.`,
      };
      update.push(u);
      push({
        kind: "anomaly",
        title: "Update anomaly",
        reason: u.reason,
        highlight: { attrs: fd.rhs, rows: worst.rows, tone: "violation" },
      });
    }

    // Deletion: a fact that lives in exactly one row disappears with that row.
    for (const [determinant, idx] of groups) {
      if (idx.length !== 1) continue;
      const d: DeletionAnomaly = {
        fd,
        determinant,
        row: idx[0],
        reason: `Row ${idx[0] + 1} is the only row with ${fmtList(fd.lhs)} = ${determinant}. Deleting it also deletes the fact ${fmtList(fd.rhs)} = ${valueKey(rows[idx[0]], fd.rhs)}.`,
      };
      deletion.push(d);
    }

    // Insertion: to store this fact alone, the rest of the primary key would have to be empty.
    // Columns the fact itself supplies (its left and right side) are not missing.
    const missing = primaryKey.filter((a) => !fd.lhs.includes(a) && !fd.rhs.includes(a));
    if (missing.length > 0) {
      const ins: InsertionAnomaly = {
        fd,
        missingKeyAttrs: missing,
        reason: `To record a new ${fmtList(fd.lhs)} with its ${fmtList(fd.rhs)}, we would also need ${fmtList(missing)} — part of the primary key ${fmtSet(primaryKey)}, which can't be empty. So the fact can't be stored on its own.`,
      };
      insertion.push(ins);
      push({
        kind: "anomaly",
        title: "Insertion anomaly",
        reason: ins.reason,
        highlight: { attrs: missing, tone: "violation" },
      });
    }
  }

  for (const d of deletion.slice(0, 3))
    push({
      kind: "anomaly",
      title: "Deletion anomaly",
      reason: d.reason,
      highlight: { rows: [d.row], attrs: d.fd.rhs, tone: "violation" },
    });

  const totalRedundantCells = redundancy.reduce((n, r) => n + r.redundantCells, 0);
  push({
    kind: totalRedundantCells > 0 ? "anomaly" : "info",
    title: `${totalRedundantCells} repeated cell${totalRedundantCells === 1 ? "" : "s"}`,
    reason:
      totalRedundantCells > 0
        ? `Across these ${rows.length} rows, ${totalRedundantCells} cells repeat a fact already stored elsewhere. Each copy is a chance for the data to disagree.`
        : `No fact is stored twice in these rows.`,
    highlight: { tone: totalRedundantCells > 0 ? "violation" : "fixed" },
  });

  return {
    result: { primaryKey, redundancy, totalRedundantCells, insertion, update, deletion },
    steps,
  };
}
