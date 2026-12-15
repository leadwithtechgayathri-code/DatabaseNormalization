import { describe, expect, it } from "vitest";
import { check1NF, checkNF, classifyFD, listParts } from "../normalForms";
import { fds, rel } from "./helpers";

describe("classifyFD", () => {
  const r = rel("A B C D E", "A, B -> C; A -> D; D -> E");
  it("trivial", () => expect(classifyFD(fds("A, B -> A")[0], r).kind).toBe("trivial"));
  it("full (superkey determinant)", () =>
    expect(classifyFD(fds("A, B -> C")[0], r).kind).toBe("full"));
  it("partial", () => {
    const c = classifyFD(fds("A -> D")[0], r);
    expect(c.kind).toBe("partial");
    expect(c.key).toEqual(["A", "B"]);
    expect(c.reason).toMatch(/only part of the key \{A, B\}/);
  });
  it("transitive", () => {
    const c = classifyFD(fds("D -> E")[0], r);
    expect(c.kind).toBe("transitive");
    expect(c.reason).toMatch(/key → D → E/);
  });
  it("non-key determinant (prime RHS)", () => {
    const r2 = rel("S C T", "S, C -> T; T -> C");
    expect(classifyFD(fds("T -> C")[0], r2).kind).toBe("non-key-determinant");
  });
});

describe("check1NF / listParts", () => {
  it("finds list cells and repeating groups", () => {
    const rows = [
      { ID: 1, Phone1: "98", Phone2: null, Items: "Pen, Notebook" },
      { ID: 2, Phone1: "97", Phone2: "96", Items: "Pen" },
    ];
    const r = check1NF(rows);
    expect(r.ok).toBe(false);
    expect(r.nonAtomic).toEqual([
      { row: 0, attr: "Items", value: "Pen, Notebook", parts: ["Pen", "Notebook"] },
    ]);
    expect(r.repeatingGroups).toEqual([{ stem: "Phone", attrs: ["Phone1", "Phone2"] }]);
  });
  it("atomic rows pass", () => {
    expect(check1NF([{ A: 1, B: "x" }]).ok).toBe(true);
    expect(check1NF([]).ok).toBe(true);
  });
  it("numbers and single values are atomic", () => {
    expect(listParts(5)).toBeNull();
    expect(listParts("Coimbatore")).toBeNull();
  });
});

describe("checkNF", () => {
  it("BCNF when every determinant is a key", () => {
    const { result } = checkNF(rel("A B C", "A -> B, C"));
    expect(result.highest).toBe("BCNF");
    expect(result.violations).toEqual([]);
  });

  it("1NF only when there's a partial dependency", () => {
    const { result } = checkNF(rel("A B C D", "A, B -> C; A -> D"));
    expect(result.highest).toBe("1NF");
    expect(result.violations.map((v) => v.kind)).toEqual(["partial"]);
  });

  it("catches implied partial dependencies (via closure)", () => {
    // A → B and B → C are both given; A → C (C non-prime) is implied and partial.
    const r = rel("A K B C", "A, K -> B; A -> B; B -> C");
    const { result } = checkNF(r);
    expect(result.highest).toBe("1NF");
    const partial = result.violations.find((v) => v.kind === "partial")!;
    expect(partial.fd).toEqual({ lhs: ["A"], rhs: ["B", "C"] });
  });

  it("2NF when there's only a transitive dependency", () => {
    const { result } = checkNF(rel("A B C", "A -> B; B -> C"));
    expect(result.highest).toBe("2NF");
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]).toMatchObject({
      nf: "3NF",
      kind: "transitive",
      fd: { lhs: ["B"], rhs: ["C"] },
    });
  });

  it("3NF but not BCNF (classic Student, Course, Teacher)", () => {
    const { result } = checkNF(rel("S C T", "S, C -> T; T -> C"));
    expect(result.highest).toBe("3NF");
    expect(result.violations[0]).toMatchObject({ nf: "BCNF", kind: "non-key-determinant" });
  });

  it("no FDs: the whole row is the key, BCNF", () => {
    expect(checkNF(rel("A B", "")).result.highest).toBe("BCNF");
  });

  it("UNF when sample rows hold lists", () => {
    const r = { ...rel("A B", "A -> B"), rows: [{ A: 1, B: "x, y" }] };
    const { result } = checkNF(r);
    expect(result.highest).toBe("UNF");
    expect(result.violations[0]).toMatchObject({ nf: "1NF", kind: "non-atomic", rows: [0] });
  });

  it("every step has a title and a reason", () => {
    const { steps } = checkNF(rel("A B C D", "A, B -> C; A -> D; C -> D"));
    for (const s of steps) {
      expect(s.title).toBeTruthy();
      expect(s.reason.length).toBeGreaterThan(10);
    }
    expect(steps.at(-1)!.title).toBe("Highest normal form: 1NF");
  });
});
