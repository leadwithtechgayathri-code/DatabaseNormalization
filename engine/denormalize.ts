/**
 * Denormalization helpers for Module 11 (CLAUDE.md §8.8): stored totals and summaries
 * computed from normalized tables, stale-copy detection, and a small star schema.
 * Pure functions on rows — the lessons only display their results.
 */
import type { Attr, Cell, Row } from "./types";

const num = (v: Cell | undefined) => (typeof v === "number" ? v : Number(v ?? 0));

/** Order totals from order items and product prices: Σ Qty × UnitPrice per OrderID. */
export function orderTotals(items: Row[], products: Row[]): Record<string, number> {
  const price = new Map(products.map((p) => [String(p.ProductID), num(p.UnitPrice)]));
  const totals: Record<string, number> = {};
  for (const it of items) {
    const id = String(it.OrderID);
    totals[id] = (totals[id] ?? 0) + num(it.Qty) * (price.get(String(it.ProductID)) ?? 0);
  }
  return totals;
}

export interface StaleCopy {
  /** Row index in the table that stores the copy. */
  row: number;
  key: string;
  stored: Cell;
  expected: number;
}

/** Rows whose stored summary column no longer matches the value computed from the source. */
export function findStale(
  rows: Row[],
  keyAttr: Attr,
  column: Attr,
  expected: Record<string, number>,
): StaleCopy[] {
  return rows.flatMap((r, row) => {
    const key = String(r[keyAttr]);
    const want = expected[key] ?? 0;
    return num(r[column]) === want ? [] : [{ row, key, stored: r[column] ?? null, expected: want }];
  });
}

/** AvgRating (one decimal) and ReviewCount per product, for products with reviews. */
export function ratingSummary(reviews: Row[]): Row[] {
  const by = new Map<string, number[]>();
  for (const r of reviews) {
    const id = String(r.ProductID);
    by.set(id, [...(by.get(id) ?? []), num(r.Rating)]);
  }
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([ProductID, rs]) => ({
      ProductID,
      AvgRating: Math.round((rs.reduce((s, x) => s + x, 0) / rs.length) * 10) / 10,
      ReviewCount: rs.length,
    }));
}

/** How many rows must change when one fact (attr = value) changes. */
export function rowsToChange(rows: Row[], attr: Attr, value: Cell): number {
  return rows.filter((r) => r[attr] === value).length;
}

export interface StarSchema {
  factSales: Row[];
  dimDate: Row[];
  dimProduct: Row[];
  dimCustomer: Row[];
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * A star schema from one-row-per-order-item data (the 1NF orders sheet): a fact table
 * with one row per item sold and the measures Qty and Amount, plus date, product and
 * customer dimensions.
 */
export function buildStarSchema(lines: Row[]): StarSchema {
  const uniq = (rows: Row[], key: Attr) => [
    ...new Map(rows.map((r) => [String(r[key]), r])).values(),
  ];
  const dates = [...new Set(lines.map((l) => String(l.OrderDate)))].sort();
  const dateKey = (d: string) => Number(d.replaceAll("-", ""));
  return {
    factSales: lines.map((l) => ({
      DateKey: dateKey(String(l.OrderDate)),
      ProductID: l.ProductID,
      CustomerID: l.CustomerID,
      OrderID: l.OrderID,
      Qty: num(l.Qty),
      Amount: num(l.Qty) * num(l.UnitPrice),
    })),
    dimDate: dates.map((d) => {
      const dt = new Date(`${d}T00:00:00Z`);
      return {
        DateKey: dateKey(d),
        Date: d,
        Month: d.slice(0, 7),
        Weekday: WEEKDAYS[dt.getUTCDay()],
      };
    }),
    dimProduct: uniq(lines, "ProductID").map((l) => ({
      ProductID: l.ProductID,
      ProductName: l.ProductName,
      Category: l.Category,
    })),
    dimCustomer: uniq(lines, "CustomerID").map((l) => ({
      CustomerID: l.CustomerID,
      CustomerName: l.CustomerName,
      CustomerCity: l.CustomerCity,
    })),
  };
}

/** Revenue per category from the star schema (fact ⋈ product dimension, grouped). */
export function revenueByCategory(star: StarSchema): Row[] {
  const cat = new Map(star.dimProduct.map((p) => [String(p.ProductID), String(p.Category)]));
  const sums = new Map<string, number>();
  for (const f of star.factSales) {
    const c = cat.get(String(f.ProductID)) ?? "?";
    sums.set(c, (sums.get(c) ?? 0) + num(f.Amount));
  }
  return [...sums.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([Category, Revenue]) => ({ Category, Revenue }));
}
