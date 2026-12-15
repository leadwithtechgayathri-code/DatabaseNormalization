import { describe, expect, it } from "vitest";
import { checkFDOnRows } from "../detect";
import { orders1NF } from "@/datasets/store/orders";

const rows = orders1NF.rows!;

describe("checkFDOnRows", () => {
  it("true business rules are consistent with the data", () => {
    const r = checkFDOnRows({ lhs: ["ProductID"], rhs: ["UnitPrice"] }, rows);
    expect(r.consistent).toBe(true);
    expect(r.reason).toMatch(/business rule/);
  });

  it("finds a counter-example for a wrong guess", () => {
    const r = checkFDOnRows({ lhs: ["CustomerID"], rhs: ["OrderID"] }, rows);
    expect(r.consistent).toBe(false);
    const [a, b] = r.counterExample!;
    expect(rows[a].CustomerID).toBe(rows[b].CustomerID);
    expect(rows[a].OrderID).not.toBe(rows[b].OrderID);
    expect(r.differing).toEqual(["OrderID"]);
  });

  it("an FD can look true by coincidence (data can't prove it)", () => {
    // In this sample every city has one customer — but that's not a rule.
    const r = checkFDOnRows({ lhs: ["CustomerCity"], rhs: ["CustomerID"] }, rows);
    expect(r.consistent).toBe(true);
  });

  it("warns when every left value is unique", () => {
    const r = checkFDOnRows({ lhs: ["A"], rhs: ["B"] }, [
      { A: 1, B: 2 },
      { A: 2, B: 2 },
    ]);
    expect(r.reason).toMatch(/almost no evidence/);
  });

  it("treats nulls as values", () => {
    const r = checkFDOnRows({ lhs: ["A"], rhs: ["B"] }, [
      { A: null, B: 1 },
      { A: null, B: 2 },
    ]);
    expect(r.consistent).toBe(false);
  });
});
