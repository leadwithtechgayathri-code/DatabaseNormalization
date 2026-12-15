import { describe, expect, it } from "vitest";
import { closure, closureSet, equivalent, implies } from "../closure";
import { fds } from "./helpers";

describe("closure", () => {
  // Textbook: R(A,B,C,D,E,F), F = {A→BC, E→CF, B→E, CD→EF}; {A,B}⁺ = {A,B,C,E,F}
  const F = fds("A -> B, C; E -> C, F; B -> E; C, D -> E, F");

  it("computes the textbook closure", () => {
    const { result } = closure(["A", "B"], F);
    expect(new Set(result)).toEqual(new Set(["A", "B", "C", "E", "F"]));
  });

  it("traces each FD application and ends with a no-change step", () => {
    const { steps } = closure(["A"], F);
    expect(steps[0].kind).toBe("info");
    expect(steps.at(-1)!.kind).toBe("no-change");
    const applied = steps.filter((s) => s.kind === "apply-fd");
    expect(applied.map((s) => s.title)).toEqual([
      "Apply A → B, C",
      "Apply B → E",
      "Apply E → C, F",
    ]);
    // every step explains itself
    for (const s of steps) expect(s.reason.length).toBeGreaterThan(10);
    expect(applied[0].snapshot).toEqual({ closure: ["A", "B", "C"], added: ["B", "C"] });
  });

  it("returns the input when there are no FDs", () => {
    const { result, steps } = closure(["A"], []);
    expect(result).toEqual(["A"]);
    expect(steps.at(-1)!.reason).toMatch(/just \{A\}/);
  });

  it("handles cyclic FDs without looping", () => {
    const cyc = fds("A -> B; B -> C; C -> A");
    expect(new Set(closure(["B"], cyc).result)).toEqual(new Set(["A", "B", "C"]));
  });

  it("handles duplicate FDs", () => {
    const dup = fds("A -> B; A -> B");
    expect(closure(["A"], dup).result).toEqual(["A", "B"]);
  });

  it("closure of the empty set is empty (no FDs with empty LHS)", () => {
    expect(closureSet([], F).size).toBe(0);
  });
});

describe("implies / equivalent", () => {
  const F = fds("A -> B; B -> C");
  it("derives transitivity", () => {
    expect(implies(F, { lhs: ["A"], rhs: ["C"] })).toBe(true);
    expect(implies(F, { lhs: ["C"], rhs: ["A"] })).toBe(false);
  });
  it("detects equivalent sets", () => {
    expect(equivalent(F, fds("A -> B, C; B -> C"))).toBe(true);
    expect(equivalent(F, fds("A -> C; B -> C"))).toBe(false);
  });
});
