import { describe, expect, it } from "vitest";
import { chase, decomposeBCNF, fmtSymbol, parseFDs, synthesize3NF, type Relation } from "@/engine";
import { orders1NF, ordersFinalSchema } from "@/datasets/store/orders";
import { accountManagers } from "@/datasets/store/accountManagers";

const R = (attrs: string, fds: string): Relation => {
  const r = parseFDs(fds);
  if (!r.ok && fds) throw new Error(r.error.message);
  return { name: "R", attrs: attrs.split(""), fds: r.ok ? r.fds : [] };
};

describe("chase", () => {
  it("binary split on a key of one side is lossless", () => {
    expect(
      chase(R("ABC", "A -> B"), [
        ["A", "B"],
        ["A", "C"],
      ]).result.lossless,
    ).toBe(true);
  });

  it("a split that shares a non-key is lossy", () => {
    const r = chase(R("ABC", "A -> B"), [
      ["A", "B"],
      ["B", "C"],
    ]);
    expect(r.result.lossless).toBe(false);
    expect(r.steps.at(-1)!.kind).toBe("chase-done");
    expect(r.steps.at(-1)!.title).toMatch(/lossy/);
  });

  it("with no FDs only a part holding every column is lossless", () => {
    expect(chase(R("AB", ""), [["A"], ["B"]]).result.lossless).toBe(false);
    expect(chase(R("AB", ""), [["A", "B"], ["A"]]).result.lossless).toBe(true);
  });

  it("textbook five-way decomposition (needs several rounds)", () => {
    const rel = R("ABCDE", "A -> C; B -> C; C -> D; D, E -> C; C, E -> A");
    const parts = ["AD", "AB", "BE", "CDE", "AE"].map((s) => s.split(""));
    const r = chase(rel, parts);
    expect(r.result.lossless).toBe(true);
    expect(r.steps.filter((s) => s.kind === "chase-equate").length).toBeGreaterThan(2);
  });

  it("the store's final four tables join back losslessly", () => {
    const parts = ordersFinalSchema.map((t) => ({ name: t.name, attrs: [...t.attrs] }));
    const r = chase(orders1NF, parts);
    expect(r.result.lossless).toBe(true);
    expect(parts[r.result.fullRow!].name).toBe("OrderItems");
  });

  it("3NF synthesis and BCNF results are always lossless", () => {
    for (const rel of [orders1NF, accountManagers, R("ABCD", "A, B -> C; C -> D; D -> A")]) {
      for (const d of [synthesize3NF(rel).result, decomposeBCNF(rel).result])
        expect(chase(rel, d.relations).result.lossless).toBe(true);
    }
  });

  it("rejects parts with unknown columns", () => {
    expect(() => chase(R("AB", "A -> B"), [["A", "Z"]])).toThrow(/not a column/);
  });

  it("formats symbols with subscripts", () => {
    expect(fmtSymbol("a")).toBe("a");
    expect(fmtSymbol("b12")).toBe("b₁₂");
  });
});
