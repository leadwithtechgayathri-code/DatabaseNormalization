"use client";

/**
 * Lesson visuals for Module 12 (capstone). Everything is computed by the engine from the
 * storeCapstone export: repetition counts, anomalies, the two-stage normalization, the
 * normal form of each new table, and the SQL that rebuilds the export.
 */
import { useMemo } from "react";
import { AnomalySimulator } from "@/components/viz/AnomalySimulator";
import { DecompositionView } from "@/components/viz/DecompositionView";
import { SQLConsole, type ReadyQuery } from "@/components/viz/SQLConsole";
import { ScrollX } from "@/components/ui/ScrollX";
import { capstoneTableNames, storeCapstone } from "@/datasets/store/storeCapstone";
import { detectAnomalies } from "@/engine/anomalies";
import { candidateKeys } from "@/engine/keys";
import { highestNormalForm, restrictMVD } from "@/engine/mvd";
import { normalizeSchema } from "@/engine/pipeline";
import type { SQLTable } from "@/engine/sql";
import type { MVD, Relation } from "@/engine/types";
import { fmtFD, fmtSet } from "@/engine/util";

const normalized = () => normalizeSchema(storeCapstone, capstoneTableNames);

/** A normalized table with the export's MVDs restricted to it (for its 4NF check). */
const withMVDs = (t: Relation): Relation => ({
  ...t,
  mvds: storeCapstone.mvds.map((m) => restrictMVD(m, t.attrs)).filter((m): m is MVD => !!m),
});

const th = "border-b border-border px-2 py-1.5 text-left";
const td = "border-b border-border px-2 py-1.5";

/** 12.1 — how often each fact is stored in the export (engine/detectAnomalies). */
export function CapstoneRepetition() {
  const report = useMemo(() => detectAnomalies(storeCapstone).result, []);
  const rows = report.redundancy.filter((r) => r.redundantCells > 0);
  return (
    <div className="space-y-3">
      <ScrollX label="Repeated facts in the store export">
        <table className="w-full border-collapse text-sm">
          <caption className="mb-2 text-left font-semibold">
            Repeated facts in StoreExport ({storeCapstone.rows!.length} rows)
          </caption>
          <thead>
            <tr>
              <th scope="col" className={th}>
                Rule
              </th>
              <th scope="col" className={th}>
                Facts it decides
              </th>
              <th scope="col" className={th}>
                Most copies of one fact
              </th>
              <th scope="col" className={th}>
                Extra cells
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={fmtFD(r.fd)}>
                <th scope="row" className={`${td} text-left font-mono font-normal`}>
                  {fmtFD(r.fd)}
                </th>
                <td className={td}>{new Set(r.repeated.map((g) => g.determinant)).size}</td>
                <td className={td}>{Math.max(...r.repeated.map((g) => g.rows.length))} rows</td>
                <td className={td}>{r.redundantCells}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollX>
      <p className="text-sm">
        <strong>{report.totalRedundantCells} cells</strong> repeat a fact that is already stored in
        another row.
      </p>
    </div>
  );
}

/** 12.1 — the three anomalies, caused on the export itself. */
export function CapstoneAnomalies() {
  return (
    <AnomalySimulator
      relation={storeCapstone}
      insertExample={{
        ProductID: "P6",
        ProductName: "Phone Stand",
        CategoryID: "CAT4",
        CategoryName: "Electronics",
        UnitPrice: 499,
        SupplierID: "S4",
        SupplierName: "Lumen Traders",
        SupplierCity: "Bengaluru",
      }}
      updateAttr="UnitPrice"
      deleteLhs={["CustomerID"]}
    />
  );
}

/** 12.1 — the two-stage normalization, played step by step. */
export function CapstoneNormalize() {
  const trace = useMemo(() => normalized(), []);
  return (
    <DecompositionView
      source={storeCapstone}
      trace={trace}
      label="Normalizing the store export: 3NF synthesis, then BCNF and 4NF per table"
      showRows={false}
    />
  );
}

/** 12.1 — every new table: key, rows, highest normal form and repeated cells. */
export function CapstoneResult() {
  const { tables, before } = useMemo(() => {
    const rels = normalized().result.relations;
    return {
      before: detectAnomalies(storeCapstone).result.totalRedundantCells,
      tables: rels.map((t) => {
        const rel = withMVDs(t);
        return {
          t,
          nf: highestNormalForm(rel).highest,
          repeated: detectAnomalies(rel).result.totalRedundantCells,
        };
      }),
    };
  }, []);
  const after = tables.reduce((n, x) => n + x.repeated, 0);
  return (
    <div className="space-y-3">
      <ScrollX label="The normalized store tables">
        <table className="w-full border-collapse text-sm">
          <caption className="mb-2 text-left font-semibold">
            {tables.length} tables from one export
          </caption>
          <thead>
            <tr>
              <th scope="col" className={th}>
                Table
              </th>
              <th scope="col" className={th}>
                Primary key
              </th>
              <th scope="col" className={th}>
                Rows
              </th>
              <th scope="col" className={th}>
                Highest NF
              </th>
              <th scope="col" className={th}>
                Repeated cells
              </th>
            </tr>
          </thead>
          <tbody>
            {tables.map(({ t, nf, repeated }) => (
              <tr key={t.name}>
                <th scope="row" className={`${td} text-left font-mono font-normal`}>
                  {t.name}
                </th>
                <td className={`${td} font-mono`}>{fmtSet(t.pk)}</td>
                <td className={td}>{t.rows?.length ?? 0}</td>
                <td className={td}>{nf}</td>
                <td className={td}>{repeated}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollX>
      <p className="text-sm">
        Repeated cells: <strong>{before}</strong> in the export → <strong>{after}</strong> across
        the new tables.
      </p>
    </div>
  );
}

const q = (s: string) => `"${s}"`;

/** 12.1 — build the new store in SQLite, rebuild the export with joins, compare. */
export function CapstoneSQL() {
  const { original, tables } = useMemo(() => {
    const rels = normalized().result.relations;
    const tables: SQLTable[] = rels.map((t) => ({
      name: t.name,
      attrs: t.attrs,
      pk: t.pk,
      fks: t.fks,
      rows: t.rows,
    }));
    const original: SQLTable = {
      name: storeCapstone.name,
      attrs: storeCapstone.attrs,
      pk: candidateKeys(storeCapstone).result[0],
      rows: storeCapstone.rows,
    };
    return { original, tables };
  }, []);
  const queries: ReadyQuery[] = [
    {
      label: "Order O201 as the customer sees it",
      sql: `SELECT o.${q("OrderID")}, c.${q("CustomerName")}, p.${q("ProductName")}, i.${q("Qty")}, p.${q("UnitPrice")}, k.${q("DiscountPct")}
FROM ${q("Orders")} o
  JOIN ${q("Customers")} c ON c.${q("CustomerID")} = o.${q("CustomerID")}
  JOIN ${q("OrderItems")} i ON i.${q("OrderID")} = o.${q("OrderID")}
  JOIN ${q("Products")} p ON p.${q("ProductID")} = i.${q("ProductID")}
  JOIN ${q("Coupons")} k ON k.${q("CouponCode")} = o.${q("CouponCode")}
WHERE o.${q("OrderID")} = 'O201';`,
    },
    {
      label: "Add the Phone Stand (no orders needed)",
      sql: `INSERT INTO ${q("Products")} VALUES ('P6', 'Phone Stand', 'CAT4', 499, 'S4');
SELECT * FROM ${q("Products")} ORDER BY ${q("ProductID")};`,
    },
    {
      label: "Rate a product that doesn't exist",
      sql: `INSERT INTO ${q("Ratings")} VALUES ('C1', 'P9', 5);`,
    },
    {
      label: "Stock per warehouse",
      sql: `SELECT w.${q("WarehouseCity")}, p.${q("ProductName")}, s.${q("StockQty")}
FROM ${q("Inventory")} s
  JOIN ${q("Warehouses")} w ON w.${q("WarehouseID")} = s.${q("WarehouseID")}
  JOIN ${q("Products")} p ON p.${q("ProductID")} = s.${q("ProductID")}
ORDER BY w.${q("WarehouseCity")}, p.${q("ProductName")};`,
    },
  ];
  return (
    <SQLConsole
      original={original}
      tables={tables}
      queries={queries}
      label="SQL console: the normalized QuantixKart store"
    />
  );
}
