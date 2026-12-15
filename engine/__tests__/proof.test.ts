import { describe, expect, it } from "vitest";
import { armstrongProof } from "../proof";
import { fds } from "./helpers";
import { fmtFD } from "../util";
import { orders1NF } from "@/datasets/store/orders";

describe("armstrongProof", () => {
  it("proves transitivity", () => {
    const { result } = armstrongProof(fds("A -> B; B -> C"), { lhs: ["A"], rhs: ["C"] });
    expect(result).not.toBeNull();
    expect(result!.map((l) => l.rule)).toContain("transitivity");
    expect(fmtFD(result!.at(-1)!.fd)).toBe("A → C");
  });

  it("uses only the dependencies it needs", () => {
    const { result } = armstrongProof(orders1NF.fds, { lhs: ["OrderID"], rhs: ["CustomerCity"] });
    const given = result!.filter((l) => l.rule === "given").map((l) => fmtFD(l.fd));
    expect(given).toEqual([
      "OrderID → OrderDate, CustomerID",
      "CustomerID → CustomerName, CustomerCity",
    ]);
    expect(fmtFD(result!.at(-1)!.fd)).toBe("OrderID → CustomerCity");
  });

  it("every line cites earlier lines only", () => {
    const { result } = armstrongProof(fds("A -> B; B, A -> C; C -> D"), { lhs: ["A"], rhs: ["D"] });
    result!.forEach((l, i) => l.from.forEach((j) => expect(j).toBeLessThan(i)));
  });

  it("returns null when the FD doesn't follow", () => {
    const { result, steps } = armstrongProof(fds("A -> B"), { lhs: ["B"], rhs: ["A"] });
    expect(result).toBeNull();
    expect(steps[0].reason).toMatch(/does not contain A/);
  });

  it("trivial target is just reflexivity + decomposition", () => {
    const { result } = armstrongProof([], { lhs: ["A", "B"], rhs: ["A"] });
    expect(result!.map((l) => l.rule)).toEqual(["reflexivity", "decomposition"]);
  });
});
