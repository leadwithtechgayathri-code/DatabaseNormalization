import { describe, expect, it } from "vitest";
import { candidateKeys, checkNF } from "@/engine";
import { reviews } from "./store/reviews";

describe("golden: reviews (§8.8)", () => {
  it("keys {ReviewID} and {ProductID, CustomerID}; in BCNF", () => {
    expect(candidateKeys(reviews).result).toEqual([["ReviewID"], ["ProductID", "CustomerID"]]);
    expect(checkNF(reviews).result.highest).toBe("BCNF");
  });
});
