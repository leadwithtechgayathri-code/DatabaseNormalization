// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AnomalySimulator } from "../viz/AnomalySimulator";
import { newProduct, orders1NF } from "@/datasets/store/orders";
import { parseFDs } from "@/engine/parse";

afterEach(cleanup);

describe("AnomalySimulator on the 1NF orders sheet", () => {
  it("blocks inserting a product with no order", () => {
    render(<AnomalySimulator relation={orders1NF} insertExample={{ ...newProduct }} />);
    fireEvent.click(screen.getByRole("button", { name: /Try to add this row/ }));
    expect(screen.getByText("Blocked: insertion anomaly")).toBeTruthy();
  });

  it("flags copies that disagree after one price edit", () => {
    render(<AnomalySimulator relation={orders1NF} initialTab="update" updateAttr="UnitPrice" />);
    fireEvent.change(screen.getByLabelText(/UnitPrice of ProductID P2/), {
      target: { value: "75" },
    });
    expect(screen.getByText(/3 rows now disagree about the UnitPrice of P2/)).toBeTruthy();
  });

  it("deleting Rahul's only order loses Rahul", () => {
    render(
      <AnomalySimulator relation={orders1NF} initialTab="delete" deleteLhs={["CustomerID"]} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Delete row/ }));
    expect(screen.getByText(/Rahul Nair.*is gone too/)).toBeTruthy();
  });

  it("shows Fixed on a normalized table", () => {
    const p = parseFDs("ProductID -> ProductName, Category, UnitPrice");
    if (!p.ok) throw new Error();
    const products = {
      name: "Products",
      attrs: ["ProductID", "ProductName", "Category", "UnitPrice"],
      fds: p.fds,
      rows: [
        { ProductID: "P1", ProductName: "Pen", Category: "Stationery", UnitPrice: 20 },
        { ProductID: "P2", ProductName: "Notebook", Category: "Stationery", UnitPrice: 60 },
      ],
    };
    render(<AnomalySimulator relation={products} />);
    expect(screen.getByText("No insertion anomaly")).toBeTruthy();
  });
});
