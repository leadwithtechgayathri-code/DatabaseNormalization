import { describe, expect, it } from "vitest";
import { findOrphans, projectRows, referencingRows } from "../integrity";
import { isFullDependency } from "../normalForms";
import { orders1NF } from "@/datasets/store/orders";
import { fds } from "./helpers";

const rows = orders1NF.rows!;

describe("projectRows", () => {
  it("projects distinct customers", () => {
    const c = projectRows(rows, ["CustomerID", "CustomerName", "CustomerCity"]);
    expect(c.map((r) => r.CustomerID)).toEqual(["C1", "C2", "C3", "C4"]);
  });
});

describe("foreign keys", () => {
  const customers = projectRows(rows, ["CustomerID", "CustomerName"]);
  const orders = projectRows(rows, ["OrderID", "CustomerID"]);
  it("finds orphans", () => {
    expect(findOrphans(orders, ["CustomerID"], customers, ["CustomerID"])).toEqual([]);
    const bad = [
      ...orders,
      { OrderID: "O999", CustomerID: "C9" },
      { OrderID: "O998", CustomerID: null },
    ];
    expect(findOrphans(bad, ["CustomerID"], customers, ["CustomerID"])).toEqual([7]);
  });
  it("finds referencing rows", () => {
    expect(
      referencingRows(orders, ["CustomerID"], customers[0], ["CustomerID"]).map(
        (i) => orders[i].OrderID,
      ),
    ).toEqual(["O101", "O103", "O107"]);
  });
});

describe("isFullDependency", () => {
  it("full and not full on the orders sheet", () => {
    expect(
      isFullDependency({ lhs: ["OrderID", "ProductID"], rhs: ["Qty"] }, orders1NF.fds).full,
    ).toBe(true);
    const r = isFullDependency(
      { lhs: ["OrderID", "ProductID"], rhs: ["ProductName"] },
      orders1NF.fds,
    );
    expect(r.full).toBe(false);
    expect(r.smaller).toEqual(["ProductID"]);
  });
  it("single attribute LHS is full", () => {
    expect(isFullDependency({ lhs: ["A"], rhs: ["B"] }, fds("A -> B")).reason).toMatch(
      /automatically full/,
    );
  });
});
