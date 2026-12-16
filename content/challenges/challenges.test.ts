import { describe, expect, it } from "vitest";
import { challenges, kindLabel } from "./data";
import {
  answerText,
  challengeRelation,
  engineAnswer,
  engineDecomposition,
  grade,
  nfOptions,
  parseTables,
  type Answer,
} from "./grade";

/** A wrong answer of the same kind, to check the grader rejects it. */
function wrongAnswer(a: Answer, attrs: string[]): Answer {
  switch (a.kind) {
    case "closure":
      return { ...a, attrs: a.attrs.slice(1) };
    case "keys":
      return { ...a, keys: [attrs] };
    case "classify":
      return { ...a, choice: a.choice === "trivial" ? "full" : "trivial" };
    case "nf":
      return { ...a, choice: a.choice === "UNF" ? "BCNF" : "UNF" };
    case "cover":
      return { ...a, text: a.text.split("\n").slice(1).join("\n") || "X -> Y" };
    case "decompose":
      return { ...a, text: attrs.join(", ") };
    default:
      return { ...a, yes: !a.yes };
  }
}

describe("challenge bank", () => {
  it("has 40+ challenges with unique ids, mostly QuantixKart, every level and kind", () => {
    expect(challenges.length).toBeGreaterThanOrEqual(40);
    expect(new Set(challenges.map((c) => c.id)).size).toBe(challenges.length);
    const store = challenges.filter((c) => c.place === "store").length;
    expect(store / challenges.length).toBeGreaterThan(0.75);
    for (const l of ["easy", "medium", "hard"])
      expect(challenges.some((c) => c.level === l)).toBe(true);
    for (const k of Object.keys(kindLabel))
      expect(
        challenges.some((c) => c.task.kind === k),
        k,
      ).toBe(true);
  });

  for (const c of challenges) {
    it(`${c.id}: grader accepts the engine's answer and rejects a wrong one`, () => {
      const rel = challengeRelation(c);
      const right = engineAnswer(c);
      expect(grade(c, right).correct).toBe(true);
      expect(grade(c, wrongAnswer(right, rel.attrs)).correct).toBe(false);
      expect(answerText(c).length).toBeGreaterThan(0);
      if (c.task.kind === "nf")
        expect(nfOptions(rel)).toContain((right as { choice: string }).choice);
      if (c.task.kind === "decompose")
        expect(engineDecomposition(c, c.task.target).steps.length).toBeGreaterThan(1);
      // Every column a task names exists in the table.
      const named =
        c.task.kind === "closure" || c.task.kind === "superkey"
          ? c.task.x
          : c.task.kind === "lossless" || c.task.kind === "preserving"
            ? c.task.parts.flatMap((p) => p.attrs)
            : [];
      for (const a of named) expect(rel.attrs).toContain(a);
    });
  }
});

describe("grader details", () => {
  const byId = (id: string) => challenges.find((c) => c.id === id)!;

  it("accepts a different but valid minimal cover order", () => {
    const c = byId("cover-order-city");
    expect(
      grade(c, { kind: "cover", text: "CustomerID -> CustomerCity\nOrderID -> CustomerID" })
        .correct,
    ).toBe(true);
    const redundant = grade(c, {
      kind: "cover",
      text: "OrderID -> CustomerID; CustomerID -> CustomerCity; OrderID -> CustomerCity",
    });
    expect(redundant.correct).toBe(false);
    expect(redundant.details.join(" ")).toContain("redundant");
  });

  it("accepts any valid BCNF split, not only the engine's", () => {
    const c = byId("decompose-inventory");
    expect(
      grade(c, {
        kind: "decompose",
        text: "A(WarehouseID, WarehouseCity)\nB(ProductID, WarehouseID, StockQty)",
      }).correct,
    ).toBe(true);
    const lossy = grade(c, {
      kind: "decompose",
      text: "A(WarehouseID, WarehouseCity)\nB(ProductID, StockQty)",
    });
    expect(lossy.correct).toBe(false);
  });

  it("3NF splits must keep every rule", () => {
    const c = byId("decompose-orders-3nf");
    const g = grade(c, {
      kind: "decompose",
      text: "Customers(CustomerID, CustomerName, CustomerCity)\nOrders(OrderID, OrderDate, CustomerID)\nProducts(ProductID, ProductName, Category, UnitPrice)\nItems(OrderID, ProductID, Qty)",
    });
    expect(g.correct).toBe(true);
  });

  it("explains a non-minimal key", () => {
    const c = byId("keys-orders");
    const g = grade(c, { kind: "keys", keys: [["OrderID", "ProductID", "Qty"]] });
    expect(g.correct).toBe(false);
    expect(g.details.join(" ")).toContain("not minimal");
  });

  it("parseTables reads names and plain lists and rejects unknown columns", () => {
    const rel = challengeRelation(byId("decompose-inventory"));
    expect(
      parseTables("W(WarehouseID, WarehouseCity)\nProductID WarehouseID StockQty", rel),
    ).toEqual({
      ok: true,
      parts: [
        { name: "W", attrs: ["WarehouseID", "WarehouseCity"] },
        { name: "Table2", attrs: ["ProductID", "WarehouseID", "StockQty"] },
      ],
    });
    expect(parseTables("X(Foo)", rel).ok).toBe(false);
  });
});
