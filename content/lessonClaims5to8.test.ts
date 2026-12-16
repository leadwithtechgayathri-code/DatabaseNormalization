/**
 * Facts stated in the lesson text of Modules 5–8. If the engine or a dataset changes so
 * that one of these no longer holds, the lesson wording must change too.
 */
import { describe, expect, it } from "vitest";
import {
  chase,
  checkFDOnRows,
  checkNF,
  decompose2NF,
  decomposeBCNF,
  detectAnomalies,
  equivalent,
  fmtFD,
  minimalCover,
  naturalJoin,
  parseFDs,
  synthesize3NF,
  to1NF,
  type Decomposition,
  type Relation,
} from "@/engine";
import { getDataset, type DatasetName } from "@/datasets/registry";
import { presetById } from "@/datasets/detectorPresets";
import { customerPhones, expandAddress } from "@/datasets/store/customerPhones";

const F = (t: string) => {
  const r = parseFDs(t);
  if (!r.ok) throw new Error(r.error.message);
  return r.fds;
};
const names = (d: Decomposition) => d.relations.map((r) => r.name);
const schema = (d: Decomposition) => d.relations.map((r) => `${r.name}(${r.attrs.join(", ")})`);
const split = (ds: DatasetName, f: typeof decompose2NF) =>
  f(getDataset(ds), presetById.get(ds)?.naming ?? {}).result;
const nf = (r: Relation) => checkNF(r).result;
const kinds = (r: Relation) => nf(r).violations.map((v) => `${v.kind} ${v.fd ? fmtFD(v.fd) : ""}`);

describe("Module 5 claims", () => {
  it("5.1: the orders export is UNF, with Products listed in 5 rows", () => {
    const r = nf(getDataset("ordersSheet"));
    expect(r.highest).toBe("UNF");
    expect(r.violations[0].reason).toMatch(/Products holds a list in 5 rows/);
    expect(kinds(getDataset("ordersSheet"))).toContain(
      "transitive CustomerID → CustomerName, CustomerCity",
    );
  });

  it("5.1: the contact sheet has a list cell and a repeating group", () => {
    const k = nf(customerPhones).violations.map((v) => v.kind);
    expect(k).toEqual(["non-atomic", "repeating-group"]);
  });

  it("5.2: separate → Customers, CustomerPhones, CustomerAddresses; Priya needs 2 × 2 = 4 flat rows", () => {
    const sep = to1NF(customerPhones, { mode: "separate", expand: { Addresses: expandAddress } });
    expect(sep.result.relations.map((t) => `${t.name}(${t.attrs.join(", ")})`)).toEqual([
      "Customers(CustomerID, CustomerName)",
      "CustomerPhones(CustomerID, Phone)",
      "CustomerAddresses(CustomerID, AddressID, Label, Street, City)",
    ]);
    const count = (t: number, id: string) =>
      sep.result.relations[t].rows.filter((r) => r.CustomerID === id).length;
    expect([count(1, "C1"), count(2, "C1")]).toEqual([2, 2]); // Priya
    expect([count(1, "C3"), count(2, "C3")]).toEqual([2, 1]); // Meera
    expect([count(1, "C2"), count(2, "C2")]).toEqual([1, 1]); // Arjun
    const flat = to1NF(customerPhones, { mode: "flatten", expand: { Addresses: expandAddress } });
    expect(flat.result.relations[0].rows.filter((r) => r.CustomerID === "C1")).toHaveLength(4);
  });

  it("5.3: 7 rows become 12 with key {OrderID, ProductID}; anomalies remain", () => {
    const one = to1NF(getDataset("ordersSheet"), presetById.get("ordersSheet")!.to1NF).result;
    expect(getDataset("ordersSheet").rows).toHaveLength(7);
    expect(one.relations[0].rows).toHaveLength(12);
    expect(nf(getDataset("orders1NF")).keys).toEqual([["OrderID", "ProductID"]]);
    const a = detectAnomalies(getDataset("orders1NF")).result;
    expect([a.insertion.length, a.update.length, a.deletion.length].every((n) => n > 0)).toBe(true);
  });

  it("5.3 try-it: employee skills → Employees, EmployeeSkills, EmployeePhones", () => {
    const r = to1NF(getDataset("employeeSkills"), presetById.get("employeeSkills")!.to1NF).result;
    expect(r.relations.map((t) => t.name)).toEqual([
      "Employees",
      "EmployeeSkills",
      "EmployeePhones",
    ]);
  });
});

describe("Module 6 claims", () => {
  const orders = getDataset("orders1NF");

  it("6.1: 1NF not 2NF, two partial dependencies; only Qty needs the whole key", () => {
    expect(nf(orders).highest).toBe("1NF");
    expect(kinds(orders).filter((k) => k.startsWith("partial"))).toEqual([
      "partial OrderID → OrderDate, CustomerID, CustomerName, CustomerCity",
      "partial ProductID → ProductName, Category, UnitPrice",
    ]);
  });

  it("6.2: shipments is 2NF with two transitive problems; customers BCNF; account managers 3NF", () => {
    expect(nf(getDataset("shipments")).highest).toBe("2NF");
    expect(kinds(getDataset("shipments"))).toEqual([
      "transitive CourierID → CourierName, CourierPhone",
      "transitive Pincode → City, State",
    ]);
    expect(nf(getDataset("customers")).highest).toBe("BCNF");
    expect(nf(getDataset("accountManagers")).highest).toBe("3NF");
  });

  it("6.3: Orders, Products, OrderItems; lossless; nothing lost", () => {
    const d = split("orders1NF", decompose2NF);
    expect(names(d)).toEqual(["Orders", "Products", "OrderItems"]);
    expect(d.lost).toEqual([]);
    expect(
      chase(
        orders,
        d.relations.map((r) => r.attrs),
      ).result.lossless,
    ).toBe(true);
  });

  it("6.3: Products and OrderItems reach BCNF; Orders is 2NF with customer anomalies", () => {
    const [o, p, i] = split("orders1NF", decompose2NF).relations;
    expect([nf(o).highest, nf(p).highest, nf(i).highest]).toEqual(["2NF", "BCNF", "BCNF"]);
    const a = detectAnomalies(o).result;
    expect(a.update[0].rows).toHaveLength(3); // Priya, once per order
    expect(a.deletion.map((x) => x.determinant)).toEqual(["C3", "C4"]); // Meera, Rahul
    expect(detectAnomalies(p).result.totalRedundantCells).toBe(0);
  });

  it("6.3 try-it: enrolments → Students, Courses, Enrolments", () => {
    expect(names(split("studentCourses", decompose2NF))).toEqual([
      "Students",
      "Courses",
      "Enrolments",
    ]);
  });
});

describe("Module 7 claims", () => {
  it("7.1: the 2NF Orders table breaks 3NF through CustomerID", () => {
    const o = split("orders1NF", decompose2NF).relations[0];
    expect(nf(o).highest).toBe("2NF");
    expect(kinds(o)).toEqual(["transitive CustomerID → CustomerName, CustomerCity"]);
  });

  it("7.2: four tables, all BCNF, no repeated cells, lossless and preserving", () => {
    const d = split("orders1NF", synthesize3NF);
    expect(schema(d)).toEqual([
      "Orders(OrderID, OrderDate, CustomerID)",
      "Customers(CustomerID, CustomerName, CustomerCity)",
      "Products(ProductID, ProductName, Category, UnitPrice)",
      "OrderItems(OrderID, ProductID, Qty)",
    ]);
    expect(d.lost).toEqual([]);
    for (const t of d.relations) {
      expect(nf(t).highest).toBe("BCNF");
      expect(detectAnomalies(t).result.totalRedundantCells).toBe(0);
    }
  });

  it("7.3: shipments rules are already minimal; synthesis adds no key table and drops nothing", () => {
    const s = getDataset("shipments");
    expect(equivalent(minimalCover(s.fds).result, s.fds)).toBe(true);
    expect(minimalCover(s.fds).result).toHaveLength(8);
    const t = synthesize3NF(s, presetById.get("shipments")!.naming);
    expect(names(t.result)).toEqual(["Shipments", "Couriers", "Pincodes"]);
    expect(t.steps.some((x) => x.title.startsWith("Add a key table"))).toBe(false);
    expect(t.steps.some((x) => x.kind === "merge")).toBe(false);
  });

  it("7.3 practice: R(A,B,C,D) with A → B, C → D gets a key table (A, C)", () => {
    const d = synthesize3NF({ name: "R", attrs: ["A", "B", "C", "D"], fds: F("A -> B; C -> D") });
    expect(d.result.relations.map((r) => r.attrs.join(""))).toEqual(["AB", "CD", "AC"]);
  });

  it("7.3 try-it: college → Students, Departments", () => {
    expect(names(split("college", synthesize3NF))).toEqual(["Students", "Departments"]);
  });
});

describe("Module 8 claims", () => {
  const am = getDataset("accountManagers");

  it("8.2: 3NF not BCNF because of AccountManager → Category; Kavya twice, Anitha once", () => {
    expect(nf(am).highest).toBe("3NF");
    expect(kinds(am)).toEqual(["non-key-determinant AccountManager → Category"]);
    const a = detectAnomalies(am).result;
    expect(a.update[0].determinant).toBe("Kavya");
    expect(a.update[0].rows).toHaveLength(2);
    expect(a.deletion.map((x) => x.determinant)).toEqual(["Anitha"]);
  });

  it("8.3: ManagerCategory + CustomerManager, lossless, loses one rule", () => {
    const d = split("accountManagers", decomposeBCNF);
    expect(names(d)).toEqual(["ManagerCategory", "CustomerManager"]);
    expect(d.lost.map(fmtFD)).toEqual(["CustomerID, Category → AccountManager"]);
    expect(
      chase(
        am,
        d.relations.map((r) => r.attrs),
      ).result.lossless,
    ).toBe(true);
  });

  it("8.3: giving B1 a second manager, Anitha, breaks the lost rule after a join", () => {
    const [mc, cm] = split("accountManagers", decomposeBCNF).relations;
    const joined = naturalJoin(
      [...cm.rows!, { CustomerID: "B1", AccountManager: "Anitha" }],
      mc.rows!,
    );
    expect(checkFDOnRows(am.fds[0], joined).consistent).toBe(false);
    expect(mc.rows!.find((r) => r.AccountManager === "Anitha")?.Category).toBe("Stationery");
  });

  it("8.3 try-it: teaching is 3NF; BCNF loses Student, Course → Instructor", () => {
    expect(nf(getDataset("teaching")).highest).toBe("3NF");
    const d = split("teaching", decomposeBCNF);
    expect(names(d)).toEqual(["InstructorCourse", "StudentInstructor"]);
    expect(d.lost.map(fmtFD)).toEqual(["Student, Course → Instructor"]);
  });
});
