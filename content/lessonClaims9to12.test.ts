/**
 * Facts stated in the lesson text of Modules 9–12. If the engine or a dataset changes so
 * that one of these no longer holds, the lesson wording must change too.
 */
import { describe, expect, it } from "vitest";
import {
  binaryLosslessTest,
  candidateKeys,
  chase,
  closure,
  isDependencyPreserving,
  joinProjections,
  synthesize3NF,
} from "@/engine";
import { getDataset } from "@/datasets/registry";
import { splits } from "@/datasets/splits";
import { decomposedTables } from "@/components/lesson/presets/normalForms";

const parts = (s: keyof typeof splits) => splits[s].parts.map((p) => p.attrs);

describe("Module 9 claims", () => {
  const feb = getDataset("febOrders");

  it("9.1: the February sheet has 4 lines; Priya and Karthik share Coimbatore", () => {
    expect(feb.rows).toHaveLength(4);
    const coimbatore = new Set(
      feb.rows!.filter((r) => r.CustomerCity === "Coimbatore").map((r) => r.CustomerName),
    );
    expect([...coimbatore].sort()).toEqual(["Karthik Raja", "Priya Sharma"]);
    expect(candidateKeys(feb).result).toEqual([["OrderID", "ProductID"]]);
  });

  it("9.1: the city split joins back to 10 rows, 6 invented, none in Chennai; O109 shows Priya × P1 ×3", () => {
    const j = joinProjections(feb.rows!, parts("febLossy"), feb.attrs);
    expect(j.rows).toHaveLength(10);
    expect(j.spurious).toHaveLength(6);
    expect(j.spurious.every((r) => r.CustomerCity === "Coimbatore")).toBe(true);
    expect(
      j.spurious.some(
        (r) =>
          r.OrderID === "O109" &&
          r.CustomerName === "Priya Sharma" &&
          r.ProductID === "P1" &&
          r.Qty === 3,
      ),
    ).toBe(true);
  });

  it("9.1 practice: one more Coimbatore customer order gives 16 Coimbatore rows, 12 invented", () => {
    const rows = [
      ...feb.rows!,
      {
        OrderID: "O112",
        OrderDate: "2026-02-07",
        CustomerID: "C6",
        CustomerName: "New",
        CustomerCity: "Coimbatore",
        ProductID: "P1",
        Qty: 1,
      },
    ];
    const j = joinProjections(rows, parts("febLossy"), feb.attrs);
    expect(j.rows.filter((r) => r.CustomerCity === "Coimbatore")).toHaveLength(16);
    expect(j.spurious).toHaveLength(12);
  });

  it("9.1: the 3NF split joins back exactly", () => {
    expect(joinProjections(feb.rows!, parts("febLossless"), feb.attrs).spurious).toEqual([]);
  });

  it("9.2: binary rule — CustomerCity decides nothing; CustomerID decides Customers", () => {
    const [a, b] = parts("febLossy");
    expect(binaryLosslessTest(feb, a, b)).toMatchObject({
      closure: ["CustomerCity"],
      lossless: false,
    });
    const [c, d] = parts("febCustomers");
    expect(binaryLosslessTest(feb, c, d)).toMatchObject({
      common: ["CustomerID"],
      decides: "first",
    });
  });

  it("9.2 practice: OrderInfo / Items split is lossless via OrderID", () => {
    const r = binaryLosslessTest(
      feb,
      ["OrderID", "OrderDate", "CustomerID", "CustomerName", "CustomerCity"],
      ["OrderID", "ProductID", "Qty"],
    );
    expect(r).toMatchObject({ common: ["OrderID"], decides: "first" });
  });

  it("9.2: the chase changes nothing on the city split; on the 3NF split OrderItems becomes all a via OrderID then CustomerID", () => {
    const lossy = chase(feb, splits.febLossy.parts);
    expect(lossy.steps.map((s) => s.kind)).toEqual(["info", "chase-done"]);
    expect(lossy.result.lossless).toBe(false);
    const good = chase(feb, splits.febLossless.parts);
    expect(good.result.lossless).toBe(true);
    expect(good.result.fullRow).toBe(2); // OrderItems
    const applied = good.steps.filter((s) => s.kind === "chase-equate").map((s) => s.title);
    expect(applied[0]).toMatch(/^Apply OrderID →/);
    expect(applied.at(-1)).toMatch(/^Apply CustomerID →/);
  });

  it("9.2 quiz: R(A,B,C), A → B", () => {
    const R = { name: "R", attrs: ["A", "B", "C"], fds: [{ lhs: ["A"], rhs: ["B"] }] };
    expect(binaryLosslessTest(R, ["A", "B"], ["A", "C"]).lossless).toBe(true);
    expect(binaryLosslessTest(R, ["A", "B"], ["B", "C"]).lossless).toBe(false);
    expect(closure(["B"], R.fds).result).toEqual(["B"]);
  });

  it("9.3: AccountManagers — 3NF keeps one table with every rule; BCNF is lossless but loses CustomerID, Category → AccountManager", () => {
    const am = getDataset("accountManagers");
    const three = decomposedTables("accountManagers", "3NF");
    expect(three.map((t) => t.name)).toEqual(["AccountManagers"]);
    const bcnf = decomposedTables("accountManagers", "BCNF");
    expect(bcnf.map((t) => t.name)).toEqual(["ManagerCategory", "CustomerManager"]);
    const p = bcnf.map((t) => t.attrs);
    expect(chase(am, p).result.lossless).toBe(true);
    expect(isDependencyPreserving(am, p).result.lost).toEqual([
      { lhs: ["CustomerID", "Category"], rhs: ["AccountManager"] },
    ]);
  });

  it("9.3 practice: the orders 3NF tables preserve every rule", () => {
    const o = getDataset("orders1NF");
    const t = decomposedTables("orders1NF", "3NF");
    expect(t.map((x) => x.name).sort()).toEqual(["Customers", "OrderItems", "Orders", "Products"]);
    expect(
      isDependencyPreserving(
        o,
        t.map((x) => x.attrs),
      ).result.preserved,
    ).toBe(true);
    expect(synthesize3NF(o).result.lost).toEqual([]);
  });

  it("9.3 try it elsewhere: the employee split is lossy and loses EmpID, ProjID → Hours", () => {
    const e = getDataset("employeeProject");
    const p = parts("employeeProjectBad");
    expect(binaryLosslessTest(e, p[0], p[1]).lossless).toBe(false);
    expect(chase(e, p).result.lossless).toBe(false);
    expect(isDependencyPreserving(e, p).result.lost).toEqual([
      { lhs: ["EmpID", "ProjID"], rhs: ["Hours"] },
    ]);
  });
});
