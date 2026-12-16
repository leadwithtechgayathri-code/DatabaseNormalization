import { describe, expect, it } from "vitest";
import {
  buildStarSchema,
  findStale,
  orderTotals,
  ratingSummary,
  revenueByCategory,
  rowsToChange,
} from "@/engine";
import { orders1NF } from "@/datasets/store/orders";
import { reviews } from "@/datasets/store/reviews";

const items = orders1NF.rows!.map((r) => ({
  OrderID: r.OrderID,
  ProductID: r.ProductID,
  Qty: r.Qty,
}));
const products = [...new Map(orders1NF.rows!.map((r) => [r.ProductID, r])).values()];

describe("denormalization helpers", () => {
  it("orderTotals sums Qty × UnitPrice", () => {
    const t = orderTotals(items, products);
    expect(t.O101).toBe(2 * 20 + 60);
    expect(t.O102).toBe(3 * 60 + 350);
    expect(Object.keys(t)).toHaveLength(7);
    expect(orderTotals([], products)).toEqual({});
  });
  it("findStale reports copies that disagree with the source", () => {
    const t = orderTotals(items, products);
    const stored = Object.entries(t).map(([OrderID, OrderTotal]) => ({ OrderID, OrderTotal }));
    expect(findStale(stored, "OrderID", "OrderTotal", t)).toEqual([]);
    stored[0].OrderTotal = 1;
    expect(findStale(stored, "OrderID", "OrderTotal", t)).toEqual([
      { row: 0, key: "O101", stored: 1, expected: 100 },
    ]);
  });
  it("ratingSummary averages to one decimal and counts", () => {
    const s = ratingSummary(reviews.rows!);
    expect(s.find((r) => r.ProductID === "P4")).toEqual({
      ProductID: "P4",
      AvgRating: 4.5,
      ReviewCount: 2,
    });
    expect(s.map((r) => r.ProductID)).toEqual(["P1", "P2", "P3", "P4", "P5"]);
    expect(ratingSummary([])).toEqual([]);
  });
  it("rowsToChange counts copies of a fact", () => {
    expect(rowsToChange(orders1NF.rows!, "ProductID", "P2")).toBe(4);
  });
  it("star schema: one fact row per item; dimensions without repeats; revenue by category", () => {
    const star = buildStarSchema(orders1NF.rows!);
    expect(star.factSales).toHaveLength(orders1NF.rows!.length);
    expect(star.dimProduct).toHaveLength(5);
    expect(star.dimCustomer).toHaveLength(4);
    expect(star.dimDate[0]).toEqual({
      DateKey: 20260105,
      Date: "2026-01-05",
      Month: "2026-01",
      Weekday: "Monday",
    });
    const total = star.factSales.reduce((s, f) => s + (f.Amount as number), 0);
    expect(revenueByCategory(star).reduce((s, r) => s + (r.Revenue as number), 0)).toBe(total);
  });
});
