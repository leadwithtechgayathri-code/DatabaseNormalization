import { describe, expect, it } from "vitest";
import {
  checkNF,
  decompose2NF,
  decomposeBCNF,
  defaultTableName,
  equivalent,
  isDependencyPreserving,
  MAX_PROJECT_ATTRS,
  parseFDs,
  projectFDs,
  synthesize3NF,
  type Decomposition,
  type FD,
  type Relation,
} from "@/engine";

const F = (text: string): FD[] => {
  const r = parseFDs(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.fds;
};
const R = (attrs: string, fds: string): Relation => ({
  name: "R",
  attrs: attrs.split(""),
  fds: fds ? F(fds) : [],
});
const shape = (d: Decomposition) => d.relations.map((r) => `${r.name}(${r.attrs.join(",")})`);
const fdText = (fds: FD[]) => fds.map((f) => `${f.lhs.join(",")}->${f.rhs.join(",")}`).sort();

describe("projectFDs", () => {
  it("keeps implied dependencies on the sub-schema", () => {
    expect(fdText(projectFDs(F("A -> B; B -> C"), ["A", "C"]))).toEqual(["A->C"]);
  });

  it("projecting onto every attribute gives an equivalent set", () => {
    const fds = F("A -> B; B -> C; C, D -> E");
    expect(equivalent(projectFDs(fds, ["A", "B", "C", "D", "E"]), fds)).toBe(true);
  });

  it("returns nothing when nothing is determined", () => {
    expect(projectFDs([], ["A", "B"])).toEqual([]);
    expect(projectFDs(F("A -> B"), ["A", "C"])).toEqual([]);
  });

  it("refuses sub-schemas over the size cap", () => {
    const attrs = Array.from({ length: MAX_PROJECT_ATTRS + 1 }, (_, i) => `X${i}`);
    expect(() => projectFDs([], attrs)).toThrow(/too slow/);
  });
});

describe("isDependencyPreserving", () => {
  const rel = R("ABC", "A -> B; B -> C");
  it("is preserved when each FD fits a part", () => {
    expect(
      isDependencyPreserving(rel, [
        ["A", "B"],
        ["B", "C"],
      ]).result.preserved,
    ).toBe(true);
  });
  it("reports the lost FD", () => {
    const r = isDependencyPreserving(rel, [
      ["A", "B"],
      ["A", "C"],
    ]).result;
    expect(r.preserved).toBe(false);
    expect(fdText(r.lost)).toEqual(["B->C"]);
  });
  it("counts an FD rebuilt across parts as preserved", () => {
    // A → C holds via A → B (in AB) and B → C (in BC).
    const r = R("ABC", "A -> B; B -> C; A -> C");
    expect(
      isDependencyPreserving(r, [
        ["A", "B"],
        ["B", "C"],
      ]).result.preserved,
    ).toBe(true);
  });
});

describe("defaultTableName", () => {
  it("names a table after its determinant", () => {
    expect(defaultTableName(["CustomerID"])).toBe("Customers");
    expect(defaultTableName(["Pincode"])).toBe("Pincodes");
    expect(defaultTableName(["Status"])).toBe("Status");
    expect(defaultTableName(["OrderID", "ProductID"])).toBe("OrderProducts");
  });

  it("pluralises a final consonant + y as -ies", () => {
    expect(defaultTableName(["Category"])).toBe("Categories");
    expect(defaultTableName(["Day"])).toBe("Days");
  });
});

describe("decompose2NF", () => {
  it("splits off each partial dependency", () => {
    const d = decompose2NF(R("ABCD", "A -> C; B -> D; A, B -> A"), { remainderName: "AB" }).result;
    expect(shape(d)).toEqual(["As(A,C)", "Bs(B,D)", "AB(A,B)"]);
    expect(d.relations[2].fks.map((f) => f.references)).toEqual(["As", "Bs"]);
    expect(d.lost).toEqual([]);
  });

  it("leaves a table with a single-attribute key alone", () => {
    const d = decompose2NF(R("ABC", "A -> B; B -> C"));
    expect(shape(d.result)).toEqual(["R(A,B,C)"]);
    expect(d.steps.some((s) => s.title === "Already in 2NF")).toBe(true);
  });

  it("handles a relation with no FDs (key = all attributes)", () => {
    expect(shape(decompose2NF(R("AB", "")).result)).toEqual(["R(A,B)"]);
  });

  it("every result table is in 2NF", () => {
    const d = decompose2NF(R("ABCDE", "A -> C; C -> D; A, B -> E")).result;
    for (const t of d.relations)
      expect(["2NF", "3NF", "BCNF"]).toContain(checkNF(t).result.highest);
  });

  it("rejects FDs on attributes the relation doesn't have", () => {
    expect(() => decompose2NF(R("AB", "A -> Z"))).toThrow(/not a column/);
  });
});

describe("synthesize3NF", () => {
  it("keeps the original name when one group already holds every column", () => {
    const d = synthesize3NF({ ...R("SCI", "S, C -> I; I -> C"), name: "Teaching" }).result;
    expect(shape(d)).toEqual(["Teaching(S,C,I)"]);
  });

  it("makes one table per left side and keeps all FDs", () => {
    const d = synthesize3NF(R("ABCD", "A, B -> C; C -> D; D -> A")).result;
    expect(shape(d)).toEqual(["ABs(A,B,C)", "Cs(C,D)", "Ds(D,A)"]);
    expect(d.lost).toEqual([]);
    for (const t of d.relations) expect(["3NF", "BCNF"]).toContain(checkNF(t).result.highest);
  });

  it("adds a key table when no table holds a key", () => {
    const d = synthesize3NF(R("ABC", "A -> B"), { keyName: "Link" });
    expect(shape(d.result)).toEqual(["As(A,B)", "Link(A,C)"]);
    expect(d.steps.some((s) => s.title === "Add a key table Link")).toBe(true);
  });

  it("drops a table contained in another", () => {
    // A → B, B → A: tables AB and BA; one is dropped. Key {A, C} adds AC.
    const d = synthesize3NF(R("ABC", "A -> B; B -> A")).result;
    expect(shape(d)).toEqual(["As(A,B)", "ACs(A,C)"]);
  });

  it("with no FDs the whole relation is the key table", () => {
    expect(shape(synthesize3NF(R("AB", "")).result)).toEqual(["ABs(A,B)"]);
  });

  it("merges duplicate and redundant FDs first", () => {
    const d = synthesize3NF(R("ABC", "A -> B; A -> B; B -> C; A -> C")).result;
    expect(shape(d)).toEqual(["As(A,B)", "Bs(B,C)"]);
  });
});

describe("decomposeBCNF", () => {
  it("splits the classic 3NF-but-not-BCNF table and reports the lost FD", () => {
    const d = decomposeBCNF(R("ABC", "A, B -> C; C -> B"), {
      names: { C: "CB" },
      remainderName: "AC",
    }).result;
    expect(shape(d)).toEqual(["CB(C,B)", "AC(A,C)"]);
    expect(fdText(d.lost)).toEqual(["A,B->C"]);
    for (const t of d.relations) expect(checkNF(t).result.highest).toBe("BCNF");
  });

  it("splits repeatedly until every table is in BCNF", () => {
    const d = decomposeBCNF(R("ABCD", "A -> B; B -> C; C -> D")).result;
    expect(d.relations).toHaveLength(3);
    for (const t of d.relations) expect(checkNF(t).result.highest).toBe("BCNF");
    expect(d.lost).toEqual([]);
  });

  it("leaves a BCNF table alone", () => {
    const d = decomposeBCNF(R("AB", "A -> B"));
    expect(shape(d.result)).toEqual(["R(A,B)"]);
    expect(d.steps.some((s) => s.title === "Already in BCNF")).toBe(true);
  });

  it("handles cyclic FDs (every attribute a key)", () => {
    expect(shape(decomposeBCNF(R("ABC", "A -> B; B -> C; C -> A")).result)).toEqual(["R(A,B,C)"]);
  });

  it("every step has a title and a reason", () => {
    for (const s of decomposeBCNF(R("ABCD", "A -> B; B -> C; C -> D")).steps) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.reason.length).toBeGreaterThan(10);
    }
  });
});
