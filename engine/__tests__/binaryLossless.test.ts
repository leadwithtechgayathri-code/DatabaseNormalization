import { describe, expect, it } from "vitest";
import {
  binaryLosslessTest,
  chase,
  EngineValidationError,
  parseFDs,
  type Relation,
} from "@/engine";
import { febOrders, lossyParts } from "@/datasets/store/lossySplit";

const R = (fds: string): Relation => {
  const p = parseFDs(fds);
  if (!p.ok) throw new Error(p.error.message);
  return { name: "R", attrs: ["A", "B", "C"], fds: p.fds };
};

describe("binaryLosslessTest", () => {
  it("lossless when the shared columns decide one side", () => {
    const r = binaryLosslessTest(R("B -> C"), ["A", "B"], ["B", "C"]);
    expect(r).toMatchObject({ common: ["B"], decides: "second", lossless: true });
  });
  it("lossy when they decide neither side", () => {
    const r = binaryLosslessTest(R("A -> B"), ["A", "B"], ["B", "C"]);
    expect(r).toMatchObject({ common: ["B"], closure: ["B"], decides: null, lossless: false });
  });
  it("no shared columns is lossy unless a side is empty of extra columns", () => {
    expect(binaryLosslessTest(R(""), ["A"], ["B", "C"]).lossless).toBe(false);
  });
  it("agrees with the chase on the store's splits", () => {
    const [a, b] = lossyParts;
    expect(binaryLosslessTest(febOrders, a, b).lossless).toBe(false);
    expect(chase(febOrders, lossyParts).result.lossless).toBe(false);
    const cust = ["CustomerID", "CustomerName", "CustomerCity"];
    const rest = ["OrderID", "OrderDate", "CustomerID", "ProductID", "Qty"];
    expect(binaryLosslessTest(febOrders, cust, rest)).toMatchObject({
      decides: "first",
      lossless: true,
    });
    expect(chase(febOrders, [cust, rest]).result.lossless).toBe(true);
  });
  it("rejects unknown or missing columns", () => {
    expect(() => binaryLosslessTest(R(""), ["A", "Z"], ["B", "C"])).toThrow(EngineValidationError);
    expect(() => binaryLosslessTest(R(""), ["A"], ["B"])).toThrow(/leave out C/);
  });
});
