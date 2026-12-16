import { describe, expect, it } from "vitest";
import {
  candidateKeys,
  chase,
  check4NF,
  check5NF,
  checkMVDOnRows,
  checkNF,
  decompose4NF,
  decompose5NF,
  highestNormalForm,
  joinProjections,
  synthesize3NF,
} from "@/engine";
import { productVariants, variantTableNames } from "./store/productVariants";
import { supplyChain, supplyTableNames } from "./store/supplyChain";
import { febOrders, losslessParts, lossyParts } from "./store/lossySplit";

const shape = (rs: { name: string; attrs: string[] }[]) =>
  rs.map((r) => `${r.name}(${r.attrs.join(", ")})`);

describe("golden: productVariants (§8.6)", () => {
  it("key is all three columns; BCNF but not 4NF", () => {
    expect(candidateKeys(productVariants).result).toEqual([["ProductID", "Color", "Size"]]);
    expect(checkNF(productVariants).result.highest).toBe("BCNF");
    expect(check4NF(productVariants).result.inFourNF).toBe(false);
    expect(highestNormalForm(productVariants).highest).toBe("BCNF");
  });
  it("the data follows both MVDs", () => {
    for (const m of productVariants.mvds)
      expect(checkMVDOnRows(m, productVariants.rows!, productVariants.attrs).consistent).toBe(true);
  });
  it("4NF → ProductColors(ProductID, Color), ProductSizes(ProductID, Size), lossless", () => {
    const d = decompose4NF(productVariants, variantTableNames).result;
    expect(shape(d.relations)).toEqual([
      "ProductColors(ProductID, Color)",
      "ProductSizes(ProductID, Size)",
    ]);
    expect(d.relations.map((r) => r.rows!.length)).toEqual([4, 4]);
    expect(
      joinProjections(
        productVariants.rows!,
        d.relations.map((r) => r.attrs),
        productVariants.attrs,
      ).spurious,
    ).toEqual([]);
  });
});

describe("golden: supplyChain (§8.7)", () => {
  it("4NF but not 5NF", () => {
    expect(check4NF(supplyChain).result.inFourNF).toBe(true);
    expect(check5NF(supplyChain).result.inFiveNF).toBe(false);
    expect(highestNormalForm(supplyChain).highest).toBe("4NF");
  });
  it("three tables; any two invent rows, all three don't", () => {
    const d = decompose5NF(supplyChain, supplyTableNames);
    expect(d.result.relations.map((r) => r.name)).toEqual([
      "SupplierProduct",
      "ProductWarehouse",
      "SupplierWarehouse",
    ]);
    const parts = d.result.relations.map((r) => r.attrs);
    const rows = supplyChain.rows!;
    expect(joinProjections(rows, parts, supplyChain.attrs).spurious).toEqual([]);
    for (const [i, j] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ])
      expect(
        joinProjections(rows, [parts[i], parts[j]], supplyChain.attrs).spurious.length,
      ).toBeGreaterThan(0);
  });
});

describe("golden: lossy split (§8.5)", () => {
  it("splitting on CustomerCity invents orders; the chase agrees", () => {
    const j = joinProjections(febOrders.rows!, lossyParts, febOrders.attrs);
    expect(j.rows).toHaveLength(10);
    expect(j.spurious).toHaveLength(6);
    expect(j.spurious.some((r) => r.OrderID === "O109" && r.CustomerID === "C1")).toBe(true);
    expect(chase(febOrders, lossyParts).result.lossless).toBe(false);
  });
  it("the 3NF split joins back exactly and matches 3NF synthesis", () => {
    expect(joinProjections(febOrders.rows!, losslessParts, febOrders.attrs).spurious).toEqual([]);
    expect(chase(febOrders, losslessParts).result.lossless).toBe(true);
    expect(synthesize3NF(febOrders).result.relations.map((r) => r.attrs)).toEqual(losslessParts);
  });
});
