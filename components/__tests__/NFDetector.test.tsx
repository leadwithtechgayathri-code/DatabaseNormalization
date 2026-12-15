// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NFDetector } from "../viz/NFDetector";
import { DecompositionView } from "../viz/DecompositionView";
import { decomposeBCNF } from "@/engine/decompose";
import { accountManagers } from "@/datasets/store/accountManagers";

afterEach(cleanup);

const lastStep = (name: RegExp) => {
  const player = screen.getByRole("group", { name });
  const next = within(player).getByRole("button", { name: "Next step" });
  for (let i = 0; i < 40 && !(next as HTMLButtonElement).disabled; i++) fireEvent.click(next);
  return player;
};

describe("NFDetector", () => {
  it("finds the original sheet is not in 1NF and only offers the 1NF fix", () => {
    render(<NFDetector initial="ordersSheet" />);
    expect(screen.getByText("OrdersSheet is not even in 1NF")).toBeTruthy();
    expect((screen.getByRole("button", { name: "to 1NF" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
    expect((screen.getByRole("button", { name: "to 2NF" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("fixes the sheet to 1NF, then checks the new table", () => {
    render(<NFDetector initial="ordersSheet" />);
    fireEvent.click(screen.getByRole("button", { name: "to 1NF" }));
    fireEvent.click(screen.getByRole("button", { name: "Check the new 1NF table" }));
    expect(screen.getByText("OrdersSheet is in 1NF, not 2NF")).toBeTruthy();
    expect(screen.getAllByText("Partial").length).toBeGreaterThan(0);
  });

  it("plays the 3NF fix of the 1NF sheet to the four store tables", () => {
    render(<NFDetector initial="orders1NF" />);
    fireEvent.click(screen.getByRole("button", { name: "to 3NF" }));
    const player = lastStep(/Fixing Orders1NF to 3NF/);
    for (const t of ["Orders", "Customers", "Products", "OrderItems"])
      expect(within(player).getByRole("region", { name: new RegExp(`^${t}`) })).toBeTruthy();
    expect(within(player).getByText("Lossless ✓")).toBeTruthy();
    expect(within(player).getByText("Dependencies preserved ✓")).toBeTruthy();
  });

  it("checks a typed table and explains bad input", () => {
    render(<NFDetector initial="custom" />);
    expect(screen.getByText("R is in 2NF, not 3NF")).toBeTruthy(); // A, B → C; C → D
    fireEvent.change(screen.getByLabelText(/Dependencies/), { target: { value: "A -> Z" } });
    expect(screen.getByText("Can't check that table")).toBeTruthy();
  });

  it("marks levels on the ladder with text, not just colour", () => {
    render(<NFDetector initial="accountManagers" />);
    const ladder = screen.getByRole("navigation", { name: /Normal forms of AccountManagers/ });
    expect(within(ladder).getByText("(not satisfied)")).toBeTruthy(); // BCNF
    expect(within(ladder).getAllByText("(not checked)")).toHaveLength(2); // 4NF, 5NF
  });
});

describe("DecompositionView", () => {
  it("reports the dependency BCNF loses on the account-manager table", () => {
    render(
      <DecompositionView
        source={accountManagers}
        trace={decomposeBCNF(accountManagers, {
          names: { AccountManager: "ManagerCategory" },
          remainderName: "CustomerManager",
        })}
        label="Account managers to BCNF"
      />,
    );
    const player = lastStep(/Account managers to BCNF/);
    expect(within(player).getByText("Lossless ✓")).toBeTruthy();
    expect(
      within(player).getByText(
        /Dependencies not preserved \(lost: CustomerID, Category → AccountManager\)/,
      ),
    ).toBeTruthy();
  });
});
