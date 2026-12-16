import { describe, expect, it } from "vitest";
import { findOrphans, naturalJoin, projectRows, referencingRows } from "../integrity";
import { stageForModule } from "@/datasets/store/storeMap";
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

describe("naturalJoin", () => {
  it("combines rows that agree on shared columns", () => {
    const left = [
      { C: "B1", M: "Kavya" },
      { C: "B2", M: "Anitha" },
    ];
    const right = [
      { M: "Kavya", Cat: "Stationery" },
      { M: "Anitha", Cat: "Stationery" },
    ];
    expect(naturalJoin(left, right)).toEqual([
      { C: "B1", M: "Kavya", Cat: "Stationery" },
      { C: "B2", M: "Anitha", Cat: "Stationery" },
    ]);
  });

  it("with no shared columns gives every pair, and empty input gives nothing", () => {
    expect(naturalJoin([{ A: 1 }, { A: 2 }], [{ B: 1 }, { B: 2 }])).toHaveLength(4);
    expect(naturalJoin([], [{ B: 1 }])).toEqual([]);
  });
});

describe("store map stages", () => {
  it("grows within a module: 7.1 has four tables, 7.3 adds shipments", () => {
    expect(stageForModule(7, 1).id).toBe("3nf");
    expect(stageForModule(7, 3).id).toBe("shipments");
    expect(stageForModule(8, 2).id).toBe("shipments");
    expect(stageForModule(8, 3).id).toBe("b2b");
    expect(stageForModule(10, 1).id).toBe("b2b");
    expect(stageForModule(10, 2).id).toBe("variants");
    expect(stageForModule(10, 3).id).toBe("supply");
    expect(stageForModule(11, 2).id).toBe("denormalized");
    expect(stageForModule(12, 1).id).toBe("capstone");
  });
});
