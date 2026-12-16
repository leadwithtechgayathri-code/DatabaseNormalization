"use client";

/**
 * Lesson visuals for Module 11 (normalization in industry). Totals, summaries, the star
 * schema and row counts all come from engine functions on the store's data.
 */
import { useId, useMemo, useState } from "react";
import { CircleCheck, Minus, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import { AnimatedTable } from "@/components/viz/AnimatedTable";
import { SQLConsole, type ReadyQuery } from "@/components/viz/SQLConsole";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { ScrollX } from "@/components/ui/ScrollX";
import { getDataset } from "@/datasets/registry";
import {
  buildStarSchema,
  findStale,
  orderTotals,
  ratingSummary,
  revenueByCategory,
  rowsToChange,
} from "@/engine/denormalize";
import type { SQLTable } from "@/engine/sql";
import type { Row, Tone } from "@/engine/types";
import { decomposedTables } from "./normalForms";

const storeTables = () => decomposedTables("orders1NF", "3NF");
const table = (name: string) => storeTables().find((t) => t.name === name)!;
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** 11.1 — the work each design does for everyday tasks, counted on the store's data. */
export function WorkloadCompare() {
  const rows = useMemo(() => {
    const sheet = getDataset("orders1NF").rows!;
    const products = table("Products").rows!;
    const tables = storeTables();
    const touching = (cols: string[]) =>
      tables.filter((t) => t.attrs.some((a) => cols.includes(a) && !t.pk.includes(a))).length;
    return [
      {
        task: "Change the Notebook's price",
        kind: "write",
        sheet: `${rowsToChange(sheet, "ProductID", "P2")} rows rewritten`,
        normalized: `${rowsToChange(products, "ProductID", "P2")} row rewritten`,
      },
      {
        task: "Show order O101 with customer and product names",
        kind: "read",
        sheet: `1 table, ${rowsToChange(sheet, "OrderID", "O101")} rows`,
        normalized: `${touching(["OrderDate", "CustomerName", "ProductName", "Qty"])} tables joined`,
      },
      {
        task: "Revenue per category for January",
        kind: "read",
        sheet: `1 table, all ${sheet.length} rows`,
        normalized: `${touching(["Category", "UnitPrice", "Qty", "OrderDate"])} tables joined, all rows`,
      },
    ];
  }, []);
  return (
    <ScrollX label="Work per task in each design">
      <table className="w-full border-collapse text-sm">
        <caption className="mb-2 text-left font-semibold">Work per task</caption>
        <thead>
          <tr className="text-left">
            <th scope="col" className="border-b border-border px-2 py-1.5">
              Task
            </th>
            <th scope="col" className="border-b border-border px-2 py-1.5">
              One sheet
            </th>
            <th scope="col" className="border-b border-border px-2 py-1.5">
              Four 3NF tables
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.task}>
              <th scope="row" className="border-b border-border px-2 py-1.5 text-left font-normal">
                <span className="mr-1 rounded bg-surface-2 px-1.5 py-0.5 text-xs font-semibold">
                  {r.kind === "write" ? "Write" : "Read"}
                </span>
                {r.task}
              </th>
              <td className="border-b border-border px-2 py-1.5">{r.sheet}</td>
              <td className="border-b border-border px-2 py-1.5">{r.normalized}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollX>
  );
}

/**
 * 11.2 — Orders stores OrderTotal. Change a quantity and watch the stored total go stale,
 * unless "keep in sync" (what a trigger does) is on.
 */
export function StoredTotalDemo() {
  const id = useId();
  const products = table("Products").rows!;
  const baseItems = table("OrderItems").rows!;
  const [items, setItems] = useState<Row[]>(baseItems);
  const [stored, setStored] = useState<Row[]>(() => {
    const t = orderTotals(baseItems, products);
    return table("Orders").rows!.map((o) => ({ ...o, OrderTotal: t[String(o.OrderID)] }));
  });
  const [sync, setSync] = useState(false);
  const truth = orderTotals(items, products);
  const stale = findStale(stored, "OrderID", "OrderTotal", truth);
  const recalc = (next: Row[]) =>
    setStored((s) => {
      const t = orderTotals(next, products);
      return s.map((o) => ({ ...o, OrderTotal: t[String(o.OrderID)] }));
    });
  const change = (i: number, d: number) => {
    const next = items.map((it, j) =>
      j === i ? { ...it, Qty: Math.max(1, Number(it.Qty) + d) } : it,
    );
    setItems(next);
    if (sync) recalc(next);
  };
  const orderTones: Record<number, Tone> = Object.fromEntries(
    stale.map((s) => [s.row, "violation" as Tone]),
  );
  return (
    <div className="space-y-3">
      <label htmlFor={`${id}-sync`} className="flex items-center gap-2 text-sm font-semibold">
        <input
          id={`${id}-sync`}
          type="checkbox"
          checked={sync}
          onChange={(e) => {
            setSync(e.target.checked);
            if (e.target.checked) recalc(items);
          }}
          className="h-4 w-4"
        />
        Keep OrderTotal in sync on every change (what a trigger does)
      </label>
      <AnimatedTable
        caption="Orders, with a stored OrderTotal"
        label="Orders with stored totals"
        attrs={["OrderID", "OrderDate", "CustomerID", "OrderTotal"]}
        rows={stored}
        pk={["OrderID"]}
        rowTones={orderTones}
      />
      <AnimatedTable
        caption="OrderItems: change a quantity"
        label="Order items"
        attrs={["OrderID", "ProductID", "Qty"]}
        rows={items}
        pk={["OrderID", "ProductID"]}
        renderCell={(row, attr, i) =>
          attr === "Qty" ? (
            <span className="inline-flex items-center gap-1">
              <Button
                variant="ghost"
                aria-label={`One fewer ${String(row.ProductID)} in ${String(row.OrderID)}`}
                onClick={() => change(i, -1)}
                disabled={Number(row.Qty) <= 1}
              >
                <Minus className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <span className="w-6 text-center font-mono">{String(row.Qty)}</span>
              <Button
                variant="ghost"
                aria-label={`One more ${String(row.ProductID)} in ${String(row.OrderID)}`}
                onClick={() => change(i, 1)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </span>
          ) : undefined
        }
      />
      <div aria-live="polite" className="space-y-2">
        {stale.length === 0 ? (
          <Callout tone="fixed" title="Every stored total matches its items">
            OrderTotal is a copy of Σ Qty × UnitPrice. Right now every copy is correct.
          </Callout>
        ) : (
          <Callout
            tone="violation"
            title={`${stale.length} stored total${stale.length === 1 ? " is" : "s are"} wrong`}
          >
            {stale
              .map(
                (s) =>
                  `${s.key} says ${rupees(Number(s.stored))}, its items add up to ${rupees(s.expected)}`,
              )
              .join("; ")}
            . This is the update anomaly again: one fact, stored twice.
          </Callout>
        )}
        {!sync && stale.length > 0 && (
          <Button onClick={() => recalc(items)}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Recalculate all totals (a nightly job)
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={() => {
            setItems(baseItems);
            recalc(baseItems);
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  );
}

/** 11.2 — AvgRating and ReviewCount computed from the Reviews table. */
export function RatingSummaryTable() {
  const summary = useMemo(() => {
    const names = new Map(table("Products").rows!.map((p) => [p.ProductID, p.ProductName]));
    return ratingSummary(getDataset("reviews").rows!).map((r) => ({
      ...r,
      ProductName: names.get(r.ProductID) ?? "",
    }));
  }, []);
  return (
    <div className="space-y-3">
      <AnimatedTable
        caption="Reviews (the source)"
        label="Reviews"
        attrs={getDataset("reviews").attrs}
        rows={getDataset("reviews").rows!}
        pk={["ReviewID"]}
      />
      <AnimatedTable
        caption="Summary columns stored on Products"
        label="Rating summary per product"
        attrs={["ProductID", "ProductName", "AvgRating", "ReviewCount"]}
        rows={summary}
        pk={["ProductID"]}
      />
    </div>
  );
}

const ORDER_TOTAL_TRIGGERS = `
ALTER TABLE "Orders" ADD COLUMN "OrderTotal" INTEGER NOT NULL DEFAULT 0;
UPDATE "Orders" SET "OrderTotal" = (
  SELECT COALESCE(SUM(i."Qty" * p."UnitPrice"), 0)
  FROM "OrderItems" i JOIN "Products" p ON p."ProductID" = i."ProductID"
  WHERE i."OrderID" = "Orders"."OrderID");
CREATE TRIGGER items_insert AFTER INSERT ON "OrderItems" BEGIN
  UPDATE "Orders" SET "OrderTotal" = "OrderTotal" +
    NEW."Qty" * (SELECT "UnitPrice" FROM "Products" WHERE "ProductID" = NEW."ProductID")
  WHERE "OrderID" = NEW."OrderID";
END;
CREATE TRIGGER items_update AFTER UPDATE OF "Qty" ON "OrderItems" BEGIN
  UPDATE "Orders" SET "OrderTotal" = "OrderTotal" +
    (NEW."Qty" - OLD."Qty") * (SELECT "UnitPrice" FROM "Products" WHERE "ProductID" = NEW."ProductID")
  WHERE "OrderID" = NEW."OrderID";
END;
CREATE TRIGGER items_delete AFTER DELETE ON "OrderItems" BEGIN
  UPDATE "Orders" SET "OrderTotal" = "OrderTotal" -
    OLD."Qty" * (SELECT "UnitPrice" FROM "Products" WHERE "ProductID" = OLD."ProductID")
  WHERE "OrderID" = OLD."OrderID";
END;`;

const CHECK_TOTALS = `SELECT o."OrderID", o."OrderTotal" AS "Stored",
  SUM(i."Qty" * p."UnitPrice") AS "FromItems"
FROM "Orders" o
  JOIN "OrderItems" i ON i."OrderID" = o."OrderID"
  JOIN "Products" p ON p."ProductID" = i."ProductID"
GROUP BY o."OrderID"
ORDER BY o."OrderID";`;

/** 11.2 — the store's 3NF tables in SQLite, with a stored OrderTotal kept up by triggers. */
export function TriggerSQL() {
  const tables = useMemo(() => storeTables() as SQLTable[], []);
  const queries: ReadyQuery[] = [
    {
      label: "Show stored totals",
      sql: `SELECT "OrderID", "OrderDate", "OrderTotal" FROM "Orders";`,
    },
    {
      label: "Buy 2 more notebooks in O101",
      sql: `UPDATE "OrderItems" SET "Qty" = "Qty" + 2 WHERE "OrderID" = 'O101' AND "ProductID" = 'P2';\nSELECT "OrderID", "OrderTotal" FROM "Orders" WHERE "OrderID" = 'O101';`,
    },
    { label: "Check totals against items", sql: CHECK_TOTALS },
    {
      label: "Change a price (not covered!)",
      sql: `UPDATE "Products" SET "UnitPrice" = 70 WHERE "ProductID" = 'P2';\n${CHECK_TOTALS}`,
    },
  ];
  return (
    <SQLConsole
      tables={tables}
      setupSQL={ORDER_TOTAL_TRIGGERS}
      queries={queries}
      initialQuery={`SELECT name, sql FROM sqlite_master WHERE type = 'trigger';`}
      label="SQL console: stored order totals and triggers"
    />
  );
}

/** 11.3 — the star schema built from the orders sheet, in SQLite. */
export function StarSchemaSQL() {
  const tables = useMemo((): SQLTable[] => {
    const star = buildStarSchema(getDataset("orders1NF").rows!);
    const attrsOf = (rows: Row[]) => Object.keys(rows[0]);
    return [
      { name: "DimDate", attrs: attrsOf(star.dimDate), pk: ["DateKey"], rows: star.dimDate },
      {
        name: "DimProduct",
        attrs: attrsOf(star.dimProduct),
        pk: ["ProductID"],
        rows: star.dimProduct,
      },
      {
        name: "DimCustomer",
        attrs: attrsOf(star.dimCustomer),
        pk: ["CustomerID"],
        rows: star.dimCustomer,
      },
      {
        name: "FactSales",
        attrs: attrsOf(star.factSales),
        pk: ["OrderID", "ProductID"],
        fks: [
          { attrs: ["DateKey"], references: "DimDate" },
          { attrs: ["ProductID"], references: "DimProduct" },
          { attrs: ["CustomerID"], references: "DimCustomer" },
        ],
        rows: star.factSales,
      },
    ];
  }, []);
  const queries: ReadyQuery[] = [
    {
      label: "Revenue by category",
      sql: `SELECT p."Category", SUM(f."Amount") AS "Revenue"\nFROM "FactSales" f JOIN "DimProduct" p ON p."ProductID" = f."ProductID"\nGROUP BY p."Category"\nORDER BY "Revenue" DESC;`,
    },
    {
      label: "Sales per weekday",
      sql: `SELECT d."Weekday", COUNT(*) AS "ItemsSold", SUM(f."Amount") AS "Revenue"\nFROM "FactSales" f JOIN "DimDate" d ON d."DateKey" = f."DateKey"\nGROUP BY d."Weekday"\nORDER BY "Revenue" DESC;`,
    },
    {
      label: "DailySales table",
      sql: `CREATE TABLE IF NOT EXISTS "DailySales" AS\nSELECT d."Date", COUNT(DISTINCT f."OrderID") AS "Orders", SUM(f."Qty") AS "Items", SUM(f."Amount") AS "Revenue"\nFROM "FactSales" f JOIN "DimDate" d ON d."DateKey" = f."DateKey"\nGROUP BY d."Date";\nSELECT * FROM "DailySales" ORDER BY "Date";`,
    },
  ];
  return (
    <SQLConsole
      tables={tables}
      queries={queries}
      initialQuery={queries[0].sql}
      label="SQL console: QuantixKart star schema"
    />
  );
}

/** 11.3 — revenue per category computed from the star schema (engine). */
export function CategoryRevenue() {
  const rows = useMemo(
    () =>
      revenueByCategory(buildStarSchema(getDataset("orders1NF").rows!)).map((r) => ({
        ...r,
        Revenue: rupees(Number(r.Revenue)),
      })),
    [],
  );
  return (
    <AnimatedTable
      caption="Revenue by category (FactSales ⋈ DimProduct)"
      label="Revenue by category"
      attrs={["Category", "Revenue"]}
      rows={rows}
    />
  );
}

/** 11.4 — an index changes how SQLite finds rows; EXPLAIN QUERY PLAN shows it. */
export function IndexSQL() {
  const tables = useMemo(() => storeTables() as SQLTable[], []);
  const find = `SELECT "CustomerID", "CustomerName" FROM "Customers" WHERE "CustomerCity" = 'Coimbatore';`;
  const queries: ReadyQuery[] = [
    { label: "Plan without an index", sql: `EXPLAIN QUERY PLAN ${find}` },
    {
      label: "Create an index on CustomerCity",
      sql: `CREATE INDEX IF NOT EXISTS idx_customers_city ON "Customers" ("CustomerCity");\nSELECT name, tbl_name FROM sqlite_master WHERE type = 'index' AND name = 'idx_customers_city';`,
    },
    { label: "Plan with the index", sql: `EXPLAIN QUERY PLAN ${find}` },
    {
      label: "Plan for the order page join",
      sql: `EXPLAIN QUERY PLAN\nSELECT o."OrderID", c."CustomerName", p."ProductName", i."Qty"\nFROM "Orders" o\n  JOIN "Customers" c ON c."CustomerID" = o."CustomerID"\n  JOIN "OrderItems" i ON i."OrderID" = o."OrderID"\n  JOIN "Products" p ON p."ProductID" = i."ProductID"\nWHERE o."OrderID" = 'O101';`,
    },
  ];
  return (
    <SQLConsole
      tables={tables}
      queries={queries}
      initialQuery={find}
      label="SQL console: indexes and query plans"
    />
  );
}

/** 11.5 — a checklist the learner ticks off (kept only on this page). */
export function DesignChecklist({ items }: { items: string[] }) {
  const id = useId();
  const [done, setDone] = useState<boolean[]>(() => items.map(() => false));
  const count = done.filter(Boolean).length;
  return (
    <fieldset className="space-y-2 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <legend className="px-1 font-semibold">Schema design checklist</legend>
      {items.map((item, i) => (
        <label key={i} htmlFor={`${id}-${i}`} className="flex items-start gap-2 text-sm">
          <input
            id={`${id}-${i}`}
            type="checkbox"
            checked={done[i]}
            onChange={(e) => setDone(done.map((d, j) => (j === i ? e.target.checked : d)))}
            className="mt-1 h-4 w-4 shrink-0"
          />
          <span>{item}</span>
        </label>
      ))}
      <p className="flex items-center gap-1 pt-1 text-sm" aria-live="polite">
        {count === items.length ? (
          <>
            <CircleCheck className="h-4 w-4 text-fixed-text" aria-hidden /> All {items.length}{" "}
            checked.
          </>
        ) : (
          <>
            <TriangleAlert className="h-4 w-4 text-muted" aria-hidden /> {count} of {items.length}{" "}
            checked.
          </>
        )}
      </p>
    </fieldset>
  );
}
