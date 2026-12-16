import { describe, expect, it } from "vitest";
import { dropContainedTables, normalizeSchema, synthesize3NF } from "@/engine";
import { getDataset } from "@/datasets/registry";
import { productVariants } from "@/datasets/store/productVariants";
import { accountManagers } from "@/datasets/store/accountManagers";

const shape = (rels: { attrs: string[] }[]) => rels.map((r) => [...r.attrs].sort().join(","));

describe("normalizeSchema", () => {
  it("matches 3NF synthesis when every synthesized table is already BCNF/4NF", () => {
    const rel = getDataset("orders1NF");
    expect(shape(normalizeSchema(rel).result.relations)).toEqual(
      shape(synthesize3NF(rel).result.relations),
    );
    expect(
      normalizeSchema(rel).steps.some((s) => s.title.includes("already in BCNF and 4NF")),
    ).toBe(true);
  });

  it("splits a 3NF table that breaks BCNF, and reports the lost rule", () => {
    const out = normalizeSchema(accountManagers).result;
    expect(shape(out.relations)).toEqual(["AccountManager,Category", "AccountManager,CustomerID"]);
    expect(out.lost).toHaveLength(1);
  });

  it("splits on declared MVDs (4NF)", () => {
    const out = normalizeSchema(productVariants).result;
    expect(shape(out.relations).sort()).toEqual(["Color,ProductID", "ProductID,Size"]);
    expect(out.lost).toEqual([]);
  });

  it("handles a relation with no FDs and no MVDs (all-key table)", () => {
    const out = normalizeSchema({ name: "R", attrs: ["A", "B"], fds: [] }).result;
    expect(shape(out.relations)).toEqual(["A,B"]);
  });
});

describe("dropContainedTables", () => {
  it("drops tables whose columns sit inside another, keeping the first of equal ones", () => {
    const titles: string[] = [];
    const push = (s: { title: string }) => {
      titles.push(s.title);
      return { ...s, id: String(titles.length) } as never;
    };
    const out = dropContainedTables(
      [
        { name: "A", attrs: ["x", "y"], pk: ["x"] },
        { name: "B", attrs: ["x", "y", "z"], pk: ["x"] },
        { name: "C", attrs: ["z", "x", "y"], pk: ["z"] },
      ],
      push,
    );
    expect(out.map((t) => t.name)).toEqual(["B"]);
    expect(titles).toEqual(["Drop A", "Drop C"]);
  });
});
