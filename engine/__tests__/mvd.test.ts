import { describe, expect, it } from "vitest";
import {
  check4NF,
  check5NF,
  checkMVDOnRows,
  decompose4NF,
  decompose5NF,
  EngineValidationError,
  fmtJD,
  fmtMVD,
  highestNormalForm,
  isJDImpliedByKeys,
  isTrivialMVD,
  joinProjections,
  parseFDs,
  parseMVDs,
  restrictMVD,
  type Relation,
} from "@/engine";

const F = (t: string) => {
  const r = parseFDs(t);
  if (!r.ok) throw new Error(r.error.message);
  return r.fds;
};
const M = (t: string) => {
  const r = parseMVDs(t);
  if (!r.ok) throw new Error(r.error.message);
  return r.mvds;
};
const R = (attrs: string, fds = "", mvds = ""): Relation => ({
  name: "R",
  attrs: attrs.split(""),
  fds: fds ? F(fds) : [],
  mvds: mvds ? M(mvds) : [],
});

describe("parseMVDs", () => {
  it("accepts ->>, →→ and ↠", () => {
    expect(M("A ->> B; C →→ D\nE ↠ F").map(fmtMVD)).toEqual(["A →→ B", "C →→ D", "E →→ F"]);
  });
  it("asks for a double arrow and points at the problem", () => {
    const r = parseMVDs("A ->> B; C -> D");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.message).toMatch(/needs a double arrow/);
      expect(r.error.position).toBe(9);
    }
  });
  it("reports a missing side with the FD parser's wording", () => {
    const r = parseMVDs("A ->> ");
    expect(r.ok).toBe(false);
  });
  it("empty text is no MVDs", () => {
    expect(parseMVDs("")).toEqual({ ok: true, mvds: [] });
  });
});

describe("trivial and restricted MVDs", () => {
  it("Y ⊆ X or X ∪ Y = R is trivial", () => {
    expect(isTrivialMVD(M("A, B ->> B")[0], ["A", "B", "C"])).toBe(true);
    expect(isTrivialMVD(M("A ->> B, C")[0], ["A", "B", "C"])).toBe(true);
    expect(isTrivialMVD(M("A ->> B")[0], ["A", "B", "C"])).toBe(false);
  });
  it("restricts to a sub-table, or returns null", () => {
    expect(restrictMVD(M("A ->> B, D")[0], ["A", "B", "C"])).toEqual({ lhs: ["A"], rhs: ["B"] });
    expect(restrictMVD(M("A ->> B")[0], ["B", "C"])).toBeNull(); // A not in the table
    expect(restrictMVD(M("A ->> B")[0], ["A", "B"])).toBeNull(); // trivial there
  });
});

describe("checkMVDOnRows", () => {
  const attrs = ["C", "T", "B"];
  const rows = [
    { C: "DB", T: "Meena", B: "Korth" },
    { C: "DB", T: "Joseph", B: "Date" },
  ];
  it("finds the missing swapped row", () => {
    const r = checkMVDOnRows(M("C ->> T")[0], rows, attrs);
    expect(r.consistent).toBe(false);
    expect(r.missingRow).toEqual({ C: "DB", T: "Meena", B: "Date" });
  });
  it("is consistent once every combination is present", () => {
    const full = [
      ...rows,
      { C: "DB", T: "Meena", B: "Date" },
      { C: "DB", T: "Joseph", B: "Korth" },
    ];
    expect(checkMVDOnRows(M("C ->> T")[0], full, attrs).consistent).toBe(true);
  });
  it("one row per X is trivially consistent", () => {
    expect(checkMVDOnRows(M("C ->> T")[0], rows.slice(0, 1), attrs).consistent).toBe(true);
  });
});

describe("check4NF", () => {
  it("textbook: Course →→ Teacher with key {Course, Teacher, Book} breaks 4NF", () => {
    const r = check4NF(R("CTB", "", "C ->> T; C ->> B")).result;
    expect(r.inFourNF).toBe(false);
    expect(r.violations.map((v) => v.kind)).toEqual(["mvd", "mvd"]);
    expect(r.violations[0].reason).toMatch(/adding one T means adding a row for each B/);
  });
  it("an MVD from a superkey is fine", () => {
    expect(check4NF(R("ABC", "A -> B, C", "A ->> B")).result.inFourNF).toBe(true);
  });
  it("trivial MVDs are ignored", () => {
    expect(check4NF(R("AB", "", "A ->> B")).result.inFourNF).toBe(true);
  });
  it("a BCNF violation is a 4NF violation", () => {
    const r = check4NF(R("ABC", "A, B -> C; C -> B")).result;
    expect(r.violations.map((v) => v.kind)).toEqual(["fd"]);
  });
  it("rejects MVDs with unknown columns", () => {
    expect(() => check4NF(R("AB", "", "A ->> Z"))).toThrow(EngineValidationError);
  });
});

describe("decompose4NF", () => {
  it("splits C →→ T into (C, T) and (C, B)", () => {
    const d = decompose4NF(R("CTB", "", "C ->> T; C ->> B"));
    expect(d.result.relations.map((r) => r.attrs.join(""))).toEqual(["CT", "CB"]);
    for (const r of d.result.relations)
      expect(check4NF({ ...r, mvds: [] }).result.inFourNF).toBe(true);
    expect(d.steps.some((s) => s.kind === "split")).toBe(true);
  });
  it("fixes FD violations too (like BCNF)", () => {
    const d = decompose4NF(R("ABC", "A, B -> C; C -> B")).result;
    expect(d.relations.map((r) => r.attrs.join("")).sort()).toEqual(["AC", "CB"].sort());
  });
  it("leaves a 4NF table alone", () => {
    const d = decompose4NF(R("AB", "A -> B"));
    expect(d.result.relations).toHaveLength(1);
    expect(d.steps.map((s) => s.title)).toContain("R is already in 4NF");
  });
});

describe("join dependencies", () => {
  const rows = [
    { S: "s1", P: "p1", W: "w2" },
    { S: "s1", P: "p2", W: "w1" },
    { S: "s2", P: "p1", W: "w1" },
    { S: "s1", P: "p1", W: "w1" },
  ];
  const parts = [
    ["S", "P"],
    ["P", "W"],
    ["S", "W"],
  ];
  const rel: Relation = { name: "R", attrs: ["S", "P", "W"], fds: [], jds: [{ parts }], rows };

  it("all three projections join back exactly; any two invent a row", () => {
    expect(joinProjections(rows, parts, rel.attrs).spurious).toEqual([]);
    for (const two of [
      [parts[0], parts[1]],
      [parts[0], parts[2]],
      [parts[1], parts[2]],
    ])
      expect(joinProjections(rows, two, rel.attrs).spurious).toHaveLength(1);
  });

  it("a JD is implied by keys when parts merge on keys (Fagin)", () => {
    const keyed = R("ABC", "A -> B, C");
    expect(
      isJDImpliedByKeys(keyed, {
        parts: [
          ["A", "B"],
          ["A", "C"],
        ],
      }),
    ).toBe(true);
    expect(isJDImpliedByKeys(rel, { parts })).toBe(false);
  });

  it("check5NF flags the cyclic JD; fmtJD writes it", () => {
    const r = check5NF(rel).result;
    expect(r.inFiveNF).toBe(false);
    expect(fmtJD(r.violations[0].jd)).toBe("*(S, P; P, W; S, W)");
  });

  it("decompose5NF makes three tables and shows the pairwise joins", () => {
    const d = decompose5NF(rel);
    expect(d.result.relations.map((r) => r.attrs.join(""))).toEqual(["SP", "PW", "SW"]);
    const joins = d.steps.filter((s) => s.title.startsWith("Join"));
    expect(joins.map((s) => s.kind)).toEqual(["violation", "violation", "violation", "info"]);
  });

  it("rejects a JD that doesn't cover every column", () => {
    expect(() => check5NF({ ...rel, jds: [{ parts: [["S", "P"]] }] })).toThrow(/misses W/);
  });
});

describe("highestNormalForm", () => {
  it("climbs to 5NF only when nothing declared breaks 4NF or 5NF", () => {
    expect(highestNormalForm(R("AB", "A -> B")).highest).toBe("5NF");
    expect(highestNormalForm(R("CTB", "", "C ->> T")).highest).toBe("BCNF");
    expect(highestNormalForm(R("ABC", "A -> B; B -> C")).highest).toBe("2NF");
  });
});
