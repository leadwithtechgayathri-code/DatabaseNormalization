import { describe, expect, it } from "vitest";
import { parseAttrs, parseFDs } from "../parse";

describe("parseFDs", () => {
  it("parses commas, spaces, ; and new lines with -> or →", () => {
    const r = parseFDs("A,B -> C; C → D\nE F -> G, H");
    expect(r).toEqual({
      ok: true,
      fds: [
        { lhs: ["A", "B"], rhs: ["C"] },
        { lhs: ["C"], rhs: ["D"] },
        { lhs: ["E", "F"], rhs: ["G", "H"] },
      ],
    });
  });

  it("accepts real attribute names and ignores blank lines", () => {
    const r = parseFDs("\n OrderID, ProductID -> Qty ;\n\n");
    expect(r.ok && r.fds).toEqual([{ lhs: ["OrderID", "ProductID"], rhs: ["Qty"] }]);
  });

  it("returns no FDs for empty input", () => {
    expect(parseFDs("")).toEqual({ ok: true, fds: [] });
  });

  it("removes duplicate attributes within a side", () => {
    const r = parseFDs("A, A -> B B");
    expect(r.ok && r.fds).toEqual([{ lhs: ["A"], rhs: ["B"] }]);
  });

  it("reports a missing arrow with its position", () => {
    const r = parseFDs("A -> B; C D");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.message).toMatch(/Missing an arrow/);
      expect(r.error.position).toBe(8);
    }
  });

  it("reports an empty side", () => {
    const l = parseFDs(" -> B");
    const rr = parseFDs("A ->");
    expect(!l.ok && l.error.message).toMatch(/left/);
    expect(!rr.ok && rr.error.message).toMatch(/right/);
  });

  it("reports two arrows in one dependency", () => {
    const r = parseFDs("A -> B -> C");
    expect(!r.ok && r.error.message).toMatch(/more than one arrow/);
    expect(!r.ok && r.error.position).toBe(7);
  });

  it("rejects invalid attribute names", () => {
    const r = parseFDs("A -> 9B");
    expect(!r.ok && r.error.message).toMatch(/"9B" is not a valid attribute name/);
    expect(!r.ok && r.error.position).toBe(5);
  });
});

describe("parseAttrs", () => {
  it("splits on commas/spaces and dedupes", () => {
    expect(parseAttrs("A, B C,,A")).toEqual(["A", "B", "C"]);
  });
});
