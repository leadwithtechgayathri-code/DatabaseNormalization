import { describe, expect, it } from "vitest";
import { candidateKeys, isSuperkey, keyBuckets, primeAttributes } from "../keys";
import { EngineValidationError } from "../types";
import { keySet, rel } from "./helpers";

describe("keyBuckets", () => {
  it("splits must / never / maybe", () => {
    const r = rel("A B C D", "A -> B; B -> C; C -> B");
    expect(keyBuckets(r)).toEqual({ mustBeInKey: ["A", "D"], neverInKey: [], maybe: ["B", "C"] });
    const r2 = rel("A B C", "A -> B; B -> C");
    expect(keyBuckets(r2)).toEqual({ mustBeInKey: ["A"], neverInKey: ["C"], maybe: ["B"] });
  });
});

describe("candidateKeys", () => {
  it("finds a single key from the must bucket", () => {
    const { result, steps } = candidateKeys(rel("A B C", "A -> B; B -> C"));
    expect(result).toEqual([["A"]]);
    expect(steps.some((s) => s.kind === "found-key")).toBe(true);
  });

  it("finds multiple keys (cyclic FDs)", () => {
    const { result } = candidateKeys(rel("A B C", "A -> B; B -> C; C -> A"));
    expect(keySet(result)).toEqual(["A", "B", "C"]);
  });

  it("textbook: R(A,B,C,D) with AB→C, C→D, D→A has keys AB, BC, BD", () => {
    const { result } = candidateKeys(rel("A B C D", "A, B -> C; C -> D; D -> A"));
    expect(keySet(result)).toEqual(["A,B", "B,C", "B,D"]);
  });

  it("all attributes form the key when there are no FDs", () => {
    expect(candidateKeys(rel("A B C", "")).result).toEqual([["A", "B", "C"]]);
  });

  it("single attribute relation", () => {
    expect(candidateKeys(rel("A", "")).result).toEqual([["A"]]);
  });

  it("returns keys smallest first and never a superset of another key", () => {
    const { result } = candidateKeys(rel("A B C D E", "A -> B, C, D, E; B, C -> A"));
    expect(keySet(result)).toEqual(["A", "B,C"]);
    expect(result[0]).toEqual(["A"]);
  });

  it("explains skipped supersets in the final step", () => {
    const { steps } = candidateKeys(rel("A B C", "A -> B; B -> A; A -> C"));
    expect(steps.at(-1)!.reason).toMatch(/skipped 1 larger combination/);
  });

  it("rejects FDs that use attributes not in the relation", () => {
    expect(() => candidateKeys(rel("A B", "A -> Z"))).toThrow(EngineValidationError);
    expect(() => candidateKeys(rel("A B", "A -> Z"))).toThrow(/"Z", which is not a column/);
  });

  it("rejects duplicate attributes", () => {
    expect(() => candidateKeys({ name: "R", attrs: ["A", "A"], fds: [] })).toThrow(/twice/);
  });
});

describe("isSuperkey / primeAttributes", () => {
  const r = rel("A B C D", "A, B -> C; C -> D; D -> A");
  it("superkeys", () => {
    expect(isSuperkey(["A", "B"], r)).toBe(true);
    expect(isSuperkey(["A", "B", "D"], r)).toBe(true);
    expect(isSuperkey(["A", "C"], r)).toBe(false);
  });
  it("prime attributes", () => {
    expect(primeAttributes(r)).toEqual(["A", "B", "C", "D"]);
    expect(primeAttributes(rel("A B C", "A -> B; B -> C"))).toEqual(["A"]);
  });
});
