/**
 * Golden tests: the engine must reproduce the designs CLAUDE.md §8 gives for the
 * QuantixKart datasets. Lessons in Modules 5–8 replay these traces.
 */
import { describe, expect, it } from "vitest";
import {
  candidateKeys,
  checkNF,
  decompose2NF,
  decomposeBCNF,
  synthesize3NF,
  to1NF,
  type Decomposition,
} from "@/engine";
import { expandOrderItem, orders1NF, ordersFinalSchema, ordersUnnormalized } from "./store/orders";
import { customerPhones, expandAddress } from "./store/customerPhones";
import { shipments } from "./store/shipments";
import { accountManagers } from "./store/accountManagers";

const shape = (d: { relations: { name: string; attrs: string[] }[] }) =>
  d.relations.map((r) => `${r.name}(${r.attrs.join(", ")})`);

const orderNames = {
  names: {
    OrderID: "Orders",
    CustomerID: "Customers",
    ProductID: "Products",
    "OrderID, ProductID": "OrderItems",
  },
  remainderName: "OrderItems",
};

/** The spec's final schema, as name(attrs) / pk / fks. */
const finalShape = ordersFinalSchema.map((t) => ({
  name: t.name,
  attrs: [...t.attrs],
  pk: [...t.pk],
  fks: t.fks.map((f) => ({ attrs: [...f.attrs], references: f.references })),
}));
const tableShape = (d: Decomposition) =>
  d.relations.map((r) => ({ name: r.name, attrs: r.attrs, pk: r.pk, fks: r.fks }));

describe("orders (§8.1)", () => {
  it("to1NF turns the original sheet into the 1NF sheet, row for row", () => {
    const { result, steps } = to1NF(ordersUnnormalized, {
      expand: { Products: expandOrderItem },
      fds: orders1NF.fds,
    });
    const [t] = result.relations;
    expect(t.attrs).toEqual(orders1NF.attrs);
    expect(t.rows).toEqual(orders1NF.rows);
    expect(t.pk).toEqual(["OrderID", "ProductID"]);
    // 1 "find the lists" step + 1 per original row + 1 "done".
    expect(steps).toHaveLength(1 + ordersUnnormalized.rows!.length + 1);
  });

  it("2NF: Orders, Products, OrderItems — customer columns still in Orders", () => {
    const d = decompose2NF(orders1NF, orderNames).result;
    expect(shape(d)).toEqual([
      "Orders(OrderID, OrderDate, CustomerID, CustomerName, CustomerCity)",
      "Products(ProductID, ProductName, Category, UnitPrice)",
      "OrderItems(OrderID, ProductID, Qty)",
    ]);
    expect(d.relations[2].fks.map((f) => f.references)).toEqual(["Orders", "Products"]);
    expect(checkNF(d.relations[0]).result.highest).toBe("2NF"); // transitive dependency remains
    expect(d.lost).toEqual([]);
  });

  it("2NF tables keep the right rows (12 lines → 7 orders, 5 products, 12 items)", () => {
    const d = decompose2NF(orders1NF, orderNames).result;
    expect(d.relations.map((r) => r.rows!.length)).toEqual([7, 5, 12]);
  });

  it("3NF synthesis gives exactly the spec's final schema", () => {
    expect(tableShape(synthesize3NF(orders1NF, orderNames).result)).toEqual([
      // Synthesis creates tables in minimal-cover order: Orders, Customers, Products, OrderItems.
      finalShape[1],
      finalShape[0],
      finalShape[2],
      finalShape[3],
    ]);
  });

  it("BCNF decomposition also reaches the final schema, losing nothing", () => {
    const d = decomposeBCNF(orders1NF, orderNames).result;
    expect(tableShape(d)).toEqual(finalShape);
    expect(d.lost).toEqual([]);
    for (const t of d.relations) expect(checkNF(t).result.highest).toBe("BCNF");
  });
});

describe("customerPhones (§8.2)", () => {
  it("separate: CustomerPhones and CustomerAddresses(CustomerID, AddressID, …)", () => {
    const { result } = to1NF(customerPhones, {
      mode: "separate",
      expand: { Addresses: expandAddress },
    });
    expect(shape(result)).toEqual([
      "Customers(CustomerID, CustomerName)",
      "CustomerPhones(CustomerID, Phone)",
      "CustomerAddresses(CustomerID, AddressID, Label, Street, City)",
    ]);
    expect(result.relations[1].rows).toHaveLength(6); // two customers have no second phone
    expect(result.relations[2].rows).toHaveLength(6);
  });

  it("flatten multiplies phones by addresses", () => {
    const [t] = to1NF(customerPhones, { expand: { Addresses: expandAddress } }).result.relations;
    // C1: 2 phones × 2 addresses, C2: 1 × 1, C3: 2 × 1, C4: 1 × 2.
    expect(t.rows).toHaveLength(4 + 1 + 2 + 2);
  });
});

describe("shipments (§8.3)", () => {
  it("is in 2NF but not 3NF", () => {
    expect(candidateKeys(shipments).result).toEqual([["ShipmentID"]]);
    expect(checkNF(shipments).result.highest).toBe("2NF");
  });

  it("3NF synthesis: Shipments, Couriers, Pincodes", () => {
    const d = synthesize3NF(shipments, {
      names: { ShipmentID: "Shipments", CourierID: "Couriers", Pincode: "Pincodes" },
    }).result;
    expect(shape(d)).toEqual([
      "Shipments(ShipmentID, OrderID, CourierID, Pincode, ShippedDate)",
      "Couriers(CourierID, CourierName, CourierPhone)",
      "Pincodes(Pincode, City, State)",
    ]);
    expect(d.relations[0].fks.map((f) => f.references)).toEqual(["Couriers", "Pincodes"]);
    expect(d.relations.map((r) => r.rows!.length)).toEqual([8, 3, 4]);
    expect(d.lost).toEqual([]);
  });
});

describe("accountManagers (§8.4)", () => {
  it("2NF and 3NF leave it alone (every attribute is prime)", () => {
    expect(shape(decompose2NF(accountManagers).result)).toEqual([
      "AccountManagers(CustomerID, Category, AccountManager)",
    ]);
    expect(synthesize3NF(accountManagers).result.relations).toHaveLength(1);
  });

  it("BCNF: ManagerCategory + CustomerManager, losing CustomerID, Category → AccountManager", () => {
    const d = decomposeBCNF(accountManagers, {
      names: { AccountManager: "ManagerCategory" },
      remainderName: "CustomerManager",
    }).result;
    expect(shape(d)).toEqual([
      "ManagerCategory(AccountManager, Category)",
      "CustomerManager(CustomerID, AccountManager)",
    ]);
    expect(d.lost.map((f) => `${f.lhs.join(", ")} → ${f.rhs.join(", ")}`)).toEqual([
      "CustomerID, Category → AccountManager",
    ]);
    expect(d.relations[1].fks).toEqual([
      { attrs: ["AccountManager"], references: "ManagerCategory" },
    ]);
  });
});
