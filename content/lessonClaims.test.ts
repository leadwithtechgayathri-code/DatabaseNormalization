/**
 * Facts stated in the lesson text (content/lessons/1–4). If the engine or a dataset
 * changes so that one of these no longer holds, the lesson wording must change too.
 */
import { describe, expect, it } from "vitest";
import {
  armstrongProof,
  candidateKeys,
  classifyFD,
  closureSet,
  implies,
  isFullDependency,
  keyBuckets,
  minimalCover,
  parseFDs,
  primeAttributes,
} from "@/engine";
import { getDataset } from "@/datasets/registry";

const fd = (t: string) => {
  const r = parseFDs(t);
  if (!r.ok) throw new Error(r.error.message);
  return r.fds[0];
};
const sorted = (xs: string[][]) => xs.map((k) => [...k].sort().join(",")).sort();
const orders = getDataset("orders1NF");

describe("lesson claims", () => {
  it("1.1: orders sheet has degree 10 and cardinality 12", () => {
    expect(orders.attrs).toHaveLength(10);
    expect(orders.rows).toHaveLength(12);
  });

  it("1.3: customers have three candidate keys", () => {
    expect(sorted(candidateKeys(getDataset("customers")).result)).toEqual([
      "CustomerID",
      "Email",
      "Phone",
    ]);
  });

  it("1.4: orders sheet key is {OrderID, ProductID}", () => {
    expect(sorted(candidateKeys(orders).result)).toEqual(["OrderID,ProductID"]);
    expect(primeAttributes(orders).sort()).toEqual(["OrderID", "ProductID"]);
  });

  it("2.1/3.1: OrderID → CustomerCity holds, UnitPrice → ProductID does not", () => {
    expect(implies(orders.fds, fd("OrderID -> CustomerCity"))).toBe(true);
    expect(implies(orders.fds, fd("UnitPrice -> ProductID"))).toBe(false);
    expect(implies(orders.fds, fd("CustomerCity -> CustomerID"))).toBe(false);
  });

  it("2.3–2.6: classifications", () => {
    expect(classifyFD(fd("OrderID, ProductID -> ProductID"), orders).kind).toBe("trivial");
    expect(classifyFD(fd("ProductID -> UnitPrice"), orders).kind).toBe("partial");
    expect(classifyFD(fd("OrderID -> CustomerName"), orders).kind).toBe("partial");
    expect(classifyFD(fd("CustomerID -> CustomerCity"), orders).kind).toBe("transitive");
    expect(classifyFD(fd("CustomerID -> CustomerCity"), getDataset("customers")).kind).not.toBe(
      "transitive",
    );
    expect(isFullDependency(fd("OrderID, ProductID -> Qty"), orders.fds).full).toBe(true);
    expect(isFullDependency(fd("OrderID, ProductID -> ProductName"), orders.fds).full).toBe(false);
  });

  it("2.7: hospital key is VisitID and DoctorID → Speciality is transitive", () => {
    const h = getDataset("hospital");
    expect(sorted(candidateKeys(h).result)).toEqual(["VisitID"]);
    expect(classifyFD(fd("DoctorID -> Speciality"), h).kind).toBe("transitive");
  });

  it("3.1/3.2: proofs exist for the lesson targets", () => {
    for (const t of [
      "OrderID -> CustomerCity",
      "OrderID -> OrderDate, CustomerName",
      "OrderID, ProductID -> Qty, UnitPrice",
    ])
      expect(armstrongProof(orders.fds, fd(t)).result).not.toBeNull();
    expect(armstrongProof(orders.fds, fd("CustomerCity -> CustomerID")).result).toBeNull();
  });

  it("3.3: closures", () => {
    expect([...closureSet(["OrderID"], orders.fds)].sort()).toEqual([
      "CustomerCity",
      "CustomerID",
      "CustomerName",
      "OrderDate",
      "OrderID",
    ]);
    expect([...closureSet(["ProductID"], orders.fds)].sort()).toEqual([
      "Category",
      "ProductID",
      "ProductName",
      "UnitPrice",
    ]);
    expect(closureSet(["OrderID", "ProductID"], orders.fds).size).toBe(10);
  });

  it("3.5: the intern's list tidies to the store's rules", () => {
    const r = parseFDs(
      "OrderID -> OrderDate, CustomerID, CustomerName; CustomerID -> CustomerName, CustomerCity; OrderID, ProductID -> ProductName, Qty; ProductID -> ProductName",
    );
    if (!r.ok) throw new Error();
    const out = minimalCover(r.fds)
      .result.map((f) => `${f.lhs.join(",")}->${f.rhs.join(",")}`)
      .sort();
    expect(out).toContain("ProductID->ProductName");
    expect(out).toContain("OrderID,ProductID->Qty");
    expect(out).not.toContain("OrderID->CustomerName");
    expect(out).not.toContain("OrderID,ProductID->ProductName");
  });

  it("4.2: abstract R has must = {A, D} and one key", () => {
    const r = getDataset("abstractR");
    expect([...keyBuckets(r).mustBeInKey].sort()).toEqual(["A", "D"]);
    expect(sorted(candidateKeys(r).result)).toEqual(["A,D"]);
    expect(keyBuckets(orders).neverInKey).toContain("Qty");
  });

  it("4.3: account managers have two keys, all attributes prime", () => {
    const a = getDataset("accountManagers");
    expect(sorted(candidateKeys(a).result)).toEqual([
      "AccountManager,CustomerID",
      "Category,CustomerID",
    ]);
    expect(primeAttributes(a)).toHaveLength(3);
  });

  it("4.3: flight bookings have two keys", () => {
    expect(candidateKeys(getDataset("flightBookings")).result).toHaveLength(2);
  });
});
