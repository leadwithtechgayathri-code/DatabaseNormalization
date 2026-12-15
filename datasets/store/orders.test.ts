import { describe, expect, it } from "vitest";
import { checkNF, candidateKeys, detectAnomalies, type Relation } from "@/engine";
import { customers, orders1NF, ordersFinalSchema, ordersUnnormalized } from "./orders";
import { parseFDs } from "@/engine/parse";

describe("QuantixKart orders — golden", () => {
  it("has 12 rows in 1NF and 7 orders un-normalized", () => {
    expect(orders1NF.rows).toHaveLength(12);
    expect(ordersUnnormalized.rows).toHaveLength(7);
    expect(ordersUnnormalized.rows![0].Products).toBe("P1 Pen ×2, P2 Notebook ×1");
  });

  it("un-normalized sheet is not in 1NF (Products holds lists)", () => {
    const { result } = checkNF(ordersUnnormalized);
    expect(result.highest).toBe("UNF");
    expect(result.violations[0]).toMatchObject({
      nf: "1NF",
      kind: "non-atomic",
      attrs: ["Products"],
    });
  });

  it("1NF sheet: key {OrderID, ProductID}", () => {
    expect(candidateKeys(orders1NF).result).toEqual([["OrderID", "ProductID"]]);
  });

  it("1NF sheet: highest NF is 1NF with two partial and one transitive dependency", () => {
    const { result } = checkNF(orders1NF);
    expect(result.highest).toBe("1NF");
    const partial = result.violations.filter((v) => v.kind === "partial").map((v) => v.fd);
    expect(partial).toEqual([
      { lhs: ["OrderID"], rhs: ["OrderDate", "CustomerID", "CustomerName", "CustomerCity"] },
      { lhs: ["ProductID"], rhs: ["ProductName", "Category", "UnitPrice"] },
    ]);
    const transitive = result.violations.filter((v) => v.kind === "transitive").map((v) => v.fd);
    expect(transitive).toEqual([{ lhs: ["CustomerID"], rhs: ["CustomerName", "CustomerCity"] }]);
  });

  it("every table of the final schema is in BCNF", () => {
    const all = parseFDs(
      "OrderID -> OrderDate, CustomerID\nCustomerID -> CustomerName, CustomerCity\nProductID -> ProductName, Category, UnitPrice\nOrderID, ProductID -> Qty",
    );
    if (!all.ok) throw new Error();
    for (const t of ordersFinalSchema) {
      const attrs = [...t.attrs];
      const rel: Relation = {
        name: t.name,
        attrs,
        fds: all.fds.filter((fd) =>
          [...fd.lhs, ...fd.rhs].every((a) => (attrs as string[]).includes(a)),
        ),
      };
      const { result } = checkNF(rel);
      expect(result.highest, t.name).toBe("BCNF");
      expect(result.keys, t.name).toEqual([[...t.pk]]);
    }
  });

  describe("anomalies on the 1NF sheet", () => {
    const { result } = detectAnomalies(orders1NF);

    it("insertion: a new product can't be stored without an order", () => {
      const ins = result.insertion.find((i) => i.fd.lhs.join() === "ProductID")!;
      expect(ins.missingKeyAttrs).toEqual(["OrderID"]);
      expect(ins.reason).toMatch(/would also need OrderID/);
    });

    it("update: Notebook's price is copied in 4 rows", () => {
      const up = result.update.find((u) => u.fd.lhs.join() === "ProductID")!;
      expect(up.determinant).toBe("P2");
      expect(up.rows).toHaveLength(4);
    });

    it("deletion: deleting Rahul's only order deletes Rahul", () => {
      const del = result.deletion.find((d) => d.fd.lhs.join() === "CustomerID")!;
      expect(del.determinant).toBe("C4");
      expect(del.reason).toMatch(/Rahul Nair \| Madurai/);
      // exactly one customer has a single row
      const singles = result.deletion.filter((d) => d.fd.lhs.join() === "CustomerID");
      expect(singles).toHaveLength(1);
    });

    it("counts repeated cells", () => {
      // Products: P1 ×1 extra, P2 ×3, P3 ×1, P4 ×1, P5 ×1 → 7 extra rows × 3 cells = 21
      const byProduct = result.redundancy.find((r) => r.fd.lhs.join() === "ProductID")!;
      expect(byProduct.redundantCells).toBe(21);
      expect(result.totalRedundantCells).toBeGreaterThan(21);
    });
  });

  it("uses distinct customers", () => {
    expect(new Set(customers.map((c) => c.CustomerID)).size).toBe(customers.length);
  });
});
