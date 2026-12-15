import { describe, expect, it } from "vitest";
import { combineByLhs, minimalCover } from "../minimalCover";
import { equivalent } from "../closure";
import { fds } from "./helpers";
import { fmtFD } from "../util";

const text = (F: ReturnType<typeof fds>) => F.map(fmtFD).sort();

describe("minimalCover", () => {
  it("textbook: {A→BC, B→C, A→B, AB→C} → {A→B, B→C}", () => {
    const F = fds("A -> B, C; B -> C; A -> B; A, B -> C");
    const { result, steps } = minimalCover(F);
    expect(text(result)).toEqual(["A → B", "B → C"]);
    expect(equivalent(result, F)).toBe(true);
    expect(steps.some((s) => s.title === "Drop A from A, B → C")).toBe(true);
    expect(steps.some((s) => s.title.startsWith("Remove"))).toBe(true);
  });

  it("removes extraneous LHS attributes", () => {
    const { result } = minimalCover(fds("A -> B; A, B -> C"));
    expect(text(result)).toEqual(["A → B", "A → C"]);
  });

  it("keeps an already-minimal set and says so", () => {
    const F = fds("A -> B; B -> C");
    const { result, steps } = minimalCover(F);
    expect(text(result)).toEqual(["A → B", "B → C"]);
    expect(steps.map((s) => s.title)).toContain("Step 2: no extraneous left-side attributes");
    expect(steps.map((s) => s.title)).toContain("Step 3: no redundant dependencies");
  });

  it("handles empty, duplicate, trivial and cyclic sets", () => {
    expect(minimalCover([]).result).toEqual([]);
    expect(text(minimalCover(fds("A -> B; A -> B; A -> A")).result)).toEqual(["A → B"]);
    const cyc = fds("A -> B; B -> A; A -> C; B -> C");
    const r = minimalCover(cyc).result;
    expect(r).toHaveLength(3);
    expect(equivalent(r, cyc)).toBe(true);
  });

  it("combineByLhs regroups", () => {
    expect(combineByLhs(fds("A -> B; A -> C; B -> C")).map(fmtFD)).toEqual(["A → B, C", "B → C"]);
  });
});
