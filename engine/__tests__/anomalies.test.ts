import { describe, expect, it } from "vitest";
import { detectAnomalies } from "../anomalies";
import { accountManagers } from "@/datasets/store/accountManagers";

describe("insertion anomaly wording", () => {
  it("doesn't list key columns the fact itself supplies", () => {
    // AccountManager → Category: storing a manager with a category only lacks CustomerID.
    const a = detectAnomalies(accountManagers).result;
    expect(a.insertion[0].missingKeyAttrs).toEqual(["CustomerID"]);
    expect(a.insertion[0].reason).toMatch(/we would also need CustomerID —/);
  });
});
