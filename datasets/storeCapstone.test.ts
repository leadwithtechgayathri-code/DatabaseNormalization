import { describe, expect, it } from "vitest";
import {
  candidateKeys,
  chase,
  checkMVDOnRows,
  checkNF,
  highestNormalForm,
  normalizeSchema,
  type Row,
} from "@/engine";
import { capstoneTableNames, storeCapstone } from "./store/storeCapstone";

const rowKey = (r: Row, attrs: string[]) => attrs.map((a) => String(r[a])).join("|");

describe("golden: storeCapstone (§8.9)", () => {
  const rel = storeCapstone;
  const out = normalizeSchema(rel, capstoneTableNames).result;

  it("is one 36-column export with 17 rows; every rule and list holds on the rows", () => {
    expect(rel.attrs).toHaveLength(36);
    expect(rel.rows).toHaveLength(17);
    for (const fd of rel.fds) {
      const seen = new Map<string, string>();
      for (const r of rel.rows!) {
        const k = rowKey(r, fd.lhs);
        const v = rowKey(r, fd.rhs);
        expect(seen.get(k) ?? v).toBe(v);
        seen.set(k, v);
      }
    }
    for (const m of rel.mvds) expect(checkMVDOnRows(m, rel.rows!, rel.attrs).consistent).toBe(true);
  });

  it("has one candidate key {OrderID, ProductID, Color, Size} and is only in 1NF", () => {
    expect(candidateKeys(rel).result).toEqual([["OrderID", "ProductID", "Color", "Size"]]);
    expect(checkNF(rel).result.highest).toBe("1NF");
    expect(highestNormalForm(rel).highest).toBe("1NF");
  });

  it("normalizes to 17 tables, each in 4NF, lossless, with no rule lost", () => {
    expect(out.relations.map((r) => r.name)).toEqual([
      "Orders",
      "Customers",
      "Addresses",
      "Pincodes",
      "Coupons",
      "Payments",
      "Shipments",
      "Couriers",
      "Products",
      "Categories",
      "Suppliers",
      "Warehouses",
      "Inventory",
      "OrderItems",
      "Ratings",
      "ProductColors",
      "ProductSizes",
    ]);
    expect(out.lost).toEqual([]);
    for (const t of out.relations) {
      const mvds = rel.mvds.flatMap((m) =>
        m.lhs.every((a) => t.attrs.includes(a)) && m.rhs.some((a) => t.attrs.includes(a))
          ? [{ lhs: m.lhs, rhs: m.rhs.filter((a) => t.attrs.includes(a)) }]
          : [],
      );
      expect(highestNormalForm({ ...t, mvds }).highest, t.name).toMatch(/4NF|5NF/);
    }
    expect(
      chase(
        rel,
        out.relations.map((r) => r.attrs),
      ).result.lossless,
    ).toBe(true);
  });
});
