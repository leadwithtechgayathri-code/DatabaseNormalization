/**
 * Facts stated in the lesson text of Modules 9–12. If the engine or a dataset changes so
 * that one of these no longer holds, the lesson wording must change too.
 */
import { describe, expect, it } from "vitest";
import {
  binaryLosslessTest,
  candidateKeys,
  chase,
  checkMVDOnRows,
  checkNF,
  closure,
  decompose4NF,
  decompose5NF,
  highestNormalForm,
  isTrivialMVD,
  isDependencyPreserving,
  joinProjections,
  synthesize3NF,
} from "@/engine";
import { getDataset } from "@/datasets/registry";
import { splits } from "@/datasets/splits";
import { presetById } from "@/datasets/detectorPresets";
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

describe("Module 10 claims", () => {
  const pv = getDataset("productVariants");
  const sc = getDataset("supplyChain");

  it("10.1: P4 has Black/Navy × 20 L/30 L; no FDs; key is all three; BCNF", () => {
    const p4 = pv.rows!.filter((r) => r.ProductID === "P4");
    expect(new Set(p4.map((r) => r.Color))).toEqual(new Set(["Black", "Navy"]));
    expect(new Set(p4.map((r) => r.Size))).toEqual(new Set(["20 L", "30 L"]));
    expect(pv.fds).toEqual([]);
    expect(candidateKeys(pv).result).toEqual([["ProductID", "Color", "Size"]]);
    expect(checkNF(pv).result.highest).toBe("BCNF");
  });

  it("10.1: adding Maroon in 20 L requires (P4, Maroon, 30 L); P3 has 2 colours", () => {
    const p4 = pv.rows!.filter((r) => r.ProductID === "P4");
    const c = checkMVDOnRows(
      pv.mvds![0],
      [...p4, { ProductID: "P4", Color: "Maroon", Size: "20 L" }],
      pv.attrs,
    );
    expect(c.missingRow).toEqual({ ProductID: "P4", Color: "Maroon", Size: "30 L" });
    expect(new Set(pv.rows!.filter((r) => r.ProductID === "P3").map((r) => r.Color)).size).toBe(2);
  });

  it("10.1 quiz: ProductID →→ Color, Size is trivial; ProductID →→ Color isn't", () => {
    expect(isTrivialMVD({ lhs: ["ProductID"], rhs: ["Color", "Size"] }, pv.attrs)).toBe(true);
    expect(isTrivialMVD(pv.mvds![0], pv.attrs)).toBe(false);
  });

  it("10.2: 4NF split gives ProductColors and ProductSizes, first violation ProductID →→ Color", () => {
    const d = decompose4NF(pv, presetById.get("productVariants")!.naming);
    expect(d.result.relations.map((r) => `${r.name}(${r.attrs.join(", ")})`)).toEqual([
      "ProductColors(ProductID, Color)",
      "ProductSizes(ProductID, Size)",
    ]);
    expect(d.steps.find((s) => s.kind === "violation")!.title).toMatch(/^ProductID →→ Color/);
  });

  it("10.3: Shipping has 4 rows, is 4NF not 5NF; each pair invents exactly one row", () => {
    expect(sc.rows).toHaveLength(4);
    expect(highestNormalForm(sc).highest).toBe("4NF");
    const [sp, pw, sw] = sc.jds![0].parts;
    const one = (a: string[], b: string[]) => joinProjections(sc.rows!, [a, b], sc.attrs).spurious;
    expect(one(sp, pw)).toEqual([
      { Supplier: "Malabar Supplies", Product: "Pen", Warehouse: "Chennai" },
    ]);
    expect(one(sp, sw)).toHaveLength(1);
    expect(one(pw, sw)).toHaveLength(1);
    expect(joinProjections(sc.rows!, [sp, pw, sw], sc.attrs).spurious).toEqual([]);
  });

  it("10.3: the 5NF split names the three tables", () => {
    const d = decompose5NF(sc, presetById.get("supplyChain")!.naming);
    expect(d.result.relations.map((r) => r.name)).toEqual([
      "SupplierProduct",
      "ProductWarehouse",
      "SupplierWarehouse",
    ]);
  });

  it("10.4 try it elsewhere: CourseMaterials is BCNF, not 4NF; 4NF gives CourseTeachers and CourseBooks", () => {
    const ctb = getDataset("courseTeacherBook");
    expect(highestNormalForm(ctb).highest).toBe("BCNF");
    const d = decompose4NF(ctb, presetById.get("courseTeacherBook")!.naming);
    expect(d.result.relations.map((r) => r.name)).toEqual(["CourseTeachers", "CourseBooks"]);
  });
});
