import { describe, expect, it } from "vitest";
import { check1NF, parseFDs, singular, to1NF, type Relation } from "@/engine";

const fds = (t: string) => {
  const r = parseFDs(t);
  if (!r.ok) throw new Error(r.error.message);
  return r.fds;
};

const sheet: Relation = {
  name: "Customers",
  attrs: ["ID", "Name", "Phone1", "Phone2", "Tags"],
  fds: fds("ID -> Name, Phone1, Phone2, Tags"),
  rows: [
    { ID: "1", Name: "Anu", Phone1: "111", Phone2: "222", Tags: "red, blue" },
    { ID: "2", Name: "Bala", Phone1: "333", Phone2: null, Tags: "green" },
    { ID: "3", Name: "Chitra", Phone1: null, Phone2: null, Tags: null },
  ],
};

describe("singular", () => {
  it("drops the plural ending", () => {
    expect(singular("Addresses")).toBe("Address");
    expect(singular("Phones")).toBe("Phone");
    expect(singular("Categories")).toBe("Category");
    expect(singular("Qty")).toBe("Qty");
  });
});

describe("to1NF flatten", () => {
  const { result, steps } = to1NF(sheet);
  const [t] = result.relations;

  it("replaces each multi-valued source with one column", () => {
    expect(t.attrs).toEqual(["ID", "Name", "Phone", "Tag"]);
  });

  it("multiplies independent lists (and says so)", () => {
    // Anu: 2 phones × 2 tags = 4; Bala: 1 × 1; Chitra: nothing → one row of NULLs.
    expect(t.rows).toHaveLength(6);
    expect(steps.some((s) => s.title.startsWith("Watch out"))).toBe(true);
  });

  it("result passes the 1NF check", () => {
    expect(check1NF(t.rows, t.attrs).ok).toBe(true);
  });

  it("every step has a reason", () => {
    for (const s of steps) expect(s.reason.length).toBeGreaterThan(10);
  });
});

describe("to1NF separate", () => {
  const { result } = to1NF(sheet, { mode: "separate" });

  it("gives each list its own table keyed by the original key", () => {
    expect(result.relations.map((r) => `${r.name}(${r.attrs.join(",")})`)).toEqual([
      "Customers(ID,Name)",
      "CustomerPhones(ID,Phone)",
      "CustomerTags(ID,Tag)",
    ]);
  });

  it("skips empty values and links back with a foreign key", () => {
    const phones = result.relations[1];
    expect(phones.rows).toEqual([
      { ID: "1", Phone: "111" },
      { ID: "1", Phone: "222" },
      { ID: "2", Phone: "333" },
    ]);
    expect(phones.fks).toEqual([{ attrs: ["ID"], references: "Customers" }]);
    expect(phones.pk).toEqual(["ID", "Phone"]);
  });

  it("keeps only the FDs that still fit the base table", () => {
    expect(result.relations[0].fds.map((f) => f.rhs)).toEqual([["Name"]]);
  });

  it("needs a key", () => {
    expect(() => to1NF({ ...sheet, fds: [] }, { mode: "separate" })).toThrow(/needs a key/);
  });
});

describe("to1NF edge cases", () => {
  it("leaves an atomic table unchanged", () => {
    const rel: Relation = {
      name: "T",
      attrs: ["A", "B"],
      fds: fds("A -> B"),
      rows: [{ A: 1, B: 2 }],
    };
    const r = to1NF(rel);
    expect(r.result.relations[0].rows).toEqual(rel.rows);
    expect(r.steps[0].title).toBe("Already in 1NF");
  });

  it("works with no rows", () => {
    const r = to1NF({ name: "T", attrs: ["A"], fds: [] });
    expect(r.result.relations[0].rows).toEqual([]);
  });
});
