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
  buildStarSchema,
  orderTotals,
  ratingSummary,
  revenueByCategory,
  rowsToChange,
  checkFDOnRows,
  detectAnomalies,
  implies,
  isSuperkey,
  keyBuckets,
  normalizeSchema,
  parseFDs,
  restrictMVD,
  type FD,
} from "@/engine";
import { capstoneTableNames, storeCapstone } from "@/datasets/store/storeCapstone";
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

describe("Module 11 claims", () => {
  const sheet = getDataset("orders1NF").rows!;
  const tables = decomposedTables("orders1NF", "3NF");
  const products = tables.find((t) => t.name === "Products")!.rows!;
  const items = tables.find((t) => t.name === "OrderItems")!.rows!;
  const touching = (cols: string[]) =>
    tables.filter((t) => t.attrs.some((a) => cols.includes(a) && !t.pk.includes(a))).length;

  it("11.1: the Notebook price lives in several sheet rows but one Products row", () => {
    expect(rowsToChange(sheet, "ProductID", "P2")).toBeGreaterThan(1);
    expect(rowsToChange(products, "ProductID", "P2")).toBe(1);
    expect(products.find((p) => p.ProductID === "P2")!.ProductName).toBe("Notebook");
  });

  it("11.1: order O101 joins four tables; revenue per category joins three", () => {
    expect(tables).toHaveLength(4);
    expect(touching(["OrderDate", "CustomerName", "ProductName", "Qty"])).toBe(4);
    expect(touching(["Category", "UnitPrice", "Qty", "OrderDate"])).toBe(3);
  });

  it("11.2: two more notebooks in O101 add ₹120 to its total", () => {
    const before = orderTotals(items, products).O101;
    const more = items.map((i) =>
      i.OrderID === "O101" && i.ProductID === "P2" ? { ...i, Qty: Number(i.Qty) + 2 } : i,
    );
    expect(items.some((i) => i.OrderID === "O101" && i.ProductID === "P2")).toBe(true);
    expect(orderTotals(more, products).O101 - before).toBe(120);
  });

  it("11.2: the backpack averages 4.5 from 2 reviews; the Phone Stand has no summary row", () => {
    const summary = ratingSummary(getDataset("reviews").rows!);
    expect(summary.find((r) => r.ProductID === "P4")).toMatchObject({
      AvgRating: 4.5,
      ReviewCount: 2,
    });
    const stand = products.find((p) => p.ProductName === "Phone Stand");
    if (stand) expect(summary.some((r) => r.ProductID === stand.ProductID)).toBe(false);
  });

  it("11.3: Bags is the top January category (₹2,400), Electronics second (₹1,798)", () => {
    const jan = sheet.filter((r) => String(r.OrderDate).startsWith("2026-01"));
    expect(jan).toHaveLength(sheet.length); // the visual uses every row as "January"
    const revenue = revenueByCategory(buildStarSchema(jan));
    expect(revenue[0]).toEqual({ Category: "Bags", Revenue: 2400 });
    expect(revenue[1]).toEqual({ Category: "Electronics", Revenue: 1798 });
  });
});

describe("Module 12 claims", () => {
  const rel = storeCapstone;
  const rows = rel.rows!;
  const trace = normalizeSchema(rel, capstoneTableNames);
  const tables = trace.result.relations;

  it("12.1: 36 columns, 17 rows, six orders; Backpack and Water Bottle lines appear four times", () => {
    expect(rel.attrs).toHaveLength(36);
    expect(rows).toHaveLength(17);
    expect(new Set(rows.map((r) => r.OrderID)).size).toBe(6);
    expect(new Set(rows.map((r) => `${r.OrderID} ${r.ProductID}`)).size).toBe(8);
    expect(rows.filter((r) => r.OrderID === "O201" && r.ProductID === "P4")).toHaveLength(4);
    expect(rows.filter((r) => r.OrderID === "O203" && r.ProductID === "P3")).toHaveLength(4);
  });

  it("12.1: C1 in 9 rows, the Backpack price in 8, 377 repeated cells", () => {
    expect(rows.filter((r) => r.CustomerID === "C1")).toHaveLength(9);
    expect(rows.filter((r) => r.ProductID === "P4")).toHaveLength(8);
    expect(rows.find((r) => r.CustomerID === "C1")!.CustomerName).toBe("Priya Sharma");
    expect(detectAnomalies(rel).result.totalRedundantCells).toBe(377);
  });

  it("12.1: CustomerID → AddressID fails on the rows (A1 vs A5); City → Pincode doesn't", () => {
    const fd = (t: string) => {
      const p = parseFDs(t);
      if (!p.ok) throw new Error(t);
      return checkFDOnRows(p.fds[0], rows);
    };
    const c = fd("CustomerID -> AddressID");
    expect(c.consistent).toBe(false);
    expect(c.reason).toContain("A1 vs A5");
    expect(fd("City -> Pincode").consistent).toBe(true);
    const cityPin: FD = { lhs: ["City"], rhs: ["Pincode"] };
    expect(implies(rel.fds, cityPin)).toBe(false);
  });

  it("12.1: 15 FDs and 2 MVDs; buckets 4 / 22 / 10; one key", () => {
    expect(rel.fds).toHaveLength(15);
    expect(rel.mvds).toHaveLength(2);
    const b = keyBuckets(rel);
    expect(b.mustBeInKey).toEqual(["OrderID", "ProductID", "Color", "Size"]);
    expect(b.neverInKey).toHaveLength(22);
    expect(b.maybe).toHaveLength(10);
    expect(candidateKeys(rel).result).toEqual([["OrderID", "ProductID", "Color", "Size"]]);
    expect(isSuperkey(["OrderID", "ProductID"], rel)).toBe(false);
  });

  it("12.1: only 1NF — 3 partial, 12 transitive, 2 MVD violations", () => {
    const nf = checkNF(rel).result;
    expect(nf.highest).toBe("1NF");
    expect(nf.violations.filter((v) => v.kind === "partial")).toHaveLength(3);
    expect(nf.violations.filter((v) => v.kind === "transitive")).toHaveLength(12);
    const four = highestNormalForm(rel).fourNF;
    expect(four.violations.filter((v) => v.mvd)).toHaveLength(2);
  });

  it("12.1: deleting O206 (Rahul Nair's only row) loses C4 and address A4", () => {
    expect(rows.filter((r) => r.CustomerID === "C4")).toHaveLength(1);
    const del = detectAnomalies(rel).result.deletion.map((d) => d.reason);
    expect(del.some((r) => r.includes("CustomerID = C4") && r.includes("Rahul Nair"))).toBe(true);
    expect(del.some((r) => r.includes("AddressID = A4"))).toBe(true);
  });

  it("12.1: 15 synthesized tables plus LineOptions; 4NF splits; LineOptions dropped; 17 tables", () => {
    const titles = trace.steps.map((s) => s.title);
    expect(titles.filter((t) => t.startsWith("Create "))).toHaveLength(15);
    expect(titles).toContain("Add a key table LineOptions");
    expect(titles).toContain("ProductID →→ Color breaks 4NF in LineOptions");
    expect(titles).toContain("Split LineOptions into ProductColors and LineOptions");
    expect(titles).toContain("Split LineOptions into ProductSizes and LineOptions");
    expect(titles).toContain("Drop LineOptions");
    expect(tables).toHaveLength(17);
    expect(trace.result.lost).toEqual([]);
    expect(
      chase(
        rel,
        tables.map((t) => t.attrs),
      ).result.lossless,
    ).toBe(true);
  });

  it("12.1: every table reaches 4NF with no repeated cells; 612 cells → 290", () => {
    for (const t of tables) {
      const mvds = rel.mvds.map((m) => restrictMVD(m, t.attrs)).filter((m) => m !== null);
      expect(["4NF", "5NF"], t.name).toContain(highestNormalForm({ ...t, mvds }).highest);
      expect(detectAnomalies(t).result.totalRedundantCells, t.name).toBe(0);
    }
    expect(rel.attrs.length * rows.length).toBe(612);
    expect(tables.reduce((n, t) => n + t.attrs.length * t.rows!.length, 0)).toBe(290);
  });

  it("12.1: a coupon's discount lives only in Coupons", () => {
    expect(tables.filter((t) => t.attrs.includes("DiscountPct")).map((t) => t.name)).toEqual([
      "Coupons",
    ]);
  });

  it("12.2: (A, B, C) with A → B, B → A is in 3NF but not BCNF", () => {
    const p = parseFDs("A -> B; B -> A");
    if (!p.ok) throw new Error("parse");
    const r = { name: "R", attrs: ["A", "B", "C"], fds: p.fds };
    expect(candidateKeys(r).result).toEqual([
      ["A", "C"],
      ["B", "C"],
    ]);
    expect(checkNF(r).result.highest).toBe("3NF");
  });
});
