import { describe, expect, it } from "vitest";
import { candidateKeys, checkNF, closure, detectAnomalies } from "@/engine";
import { customerContacts } from "./store/customers";
import { accountManagers } from "./store/accountManagers";
import { abstractR, flightBookings, hospital, library, students } from "./elsewhere";

const keys = (k: string[][]) => k.map((x) => x.join(",")).sort();

describe("golden: store datasets", () => {
  it("customers have three candidate keys", () => {
    expect(keys(candidateKeys(customerContacts).result)).toEqual(["CustomerID", "Email", "Phone"]);
    expect(checkNF(customerContacts).result.highest).toBe("BCNF");
  });
  it("account managers: two keys, 3NF but not BCNF", () => {
    expect(keys(candidateKeys(accountManagers).result)).toEqual([
      "CustomerID,AccountManager",
      "CustomerID,Category",
    ]);
    const r = checkNF(accountManagers).result;
    expect(r.highest).toBe("3NF");
    expect(r.violations[0].fd).toEqual({ lhs: ["AccountManager"], rhs: ["Category"] });
  });
});

describe("golden: elsewhere datasets", () => {
  it("library: key LoanID, 2NF, all three anomalies", () => {
    expect(candidateKeys(library).result).toEqual([["LoanID"]]);
    expect(checkNF(library).result.highest).toBe("2NF");
    const a = detectAnomalies(library).result;
    expect(a.insertion.length).toBeGreaterThan(0);
    expect(a.update.find((u) => u.fd.lhs[0] === "BookID")!.rows).toHaveLength(2);
    expect(a.deletion.find((d) => d.fd.lhs[0] === "MemberID")!.determinant).toBe("M3");
  });
  it("students: three keys", () => {
    expect(keys(candidateKeys(students).result)).toEqual(["Email", "RollNo", "StudentID"]);
  });
  it("hospital: key VisitID", () => {
    expect(candidateKeys(hospital).result).toEqual([["VisitID"]]);
  });
  it("abstract R closures and key", () => {
    expect(closure(["A"], abstractR.fds).result).toEqual(["A", "B", "C"]);
    expect(closure(["A", "D"], abstractR.fds).result.sort()).toEqual(["A", "B", "C", "D", "E"]);
    expect(candidateKeys(abstractR).result).toEqual([["A", "D"]]);
  });
  it("flight bookings: two keys", () => {
    expect(keys(candidateKeys(flightBookings).result)).toEqual([
      "FlightNo,FlightDate,Seat",
      "Passenger,FlightNo,FlightDate",
    ]);
  });
});
