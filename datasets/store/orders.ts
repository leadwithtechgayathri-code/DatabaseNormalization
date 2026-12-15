/**
 * QuantixKart running example (CLAUDE.md §8.1).
 * One spreadsheet of orders, first un-normalized (a list of products in one cell),
 * then in 1NF (one product per row). Data is built from the tables below so every
 * view of the sheet agrees.
 */
import type { Relation, Row } from "@/engine/types";
import { parseFDs } from "@/engine/parse";

interface Customer {
  CustomerID: string;
  CustomerName: string;
  CustomerCity: string;
}
interface Product {
  ProductID: string;
  ProductName: string;
  Category: string;
  UnitPrice: number;
}
interface Order {
  OrderID: string;
  OrderDate: string;
  CustomerID: string;
  items: [string, number][];
}

export const customers: Customer[] = [
  { CustomerID: "C1", CustomerName: "Priya Sharma", CustomerCity: "Coimbatore" },
  { CustomerID: "C2", CustomerName: "Arjun Kumar", CustomerCity: "Chennai" },
  { CustomerID: "C3", CustomerName: "Meera Iyer", CustomerCity: "Bengaluru" },
  // Only one order with one product → deleting it loses Rahul (deletion anomaly).
  { CustomerID: "C4", CustomerName: "Rahul Nair", CustomerCity: "Madurai" },
];

export const products: Product[] = [
  { ProductID: "P1", ProductName: "Pen", Category: "Stationery", UnitPrice: 20 },
  // In four different orders → its price is copied four times (update anomaly).
  { ProductID: "P2", ProductName: "Notebook", Category: "Stationery", UnitPrice: 60 },
  { ProductID: "P3", ProductName: "Water Bottle", Category: "Kitchen", UnitPrice: 350 },
  { ProductID: "P4", ProductName: "Backpack", Category: "Bags", UnitPrice: 1200 },
  { ProductID: "P5", ProductName: "Desk Lamp", Category: "Electronics", UnitPrice: 899 },
];

/** A product the store wants to start selling — it has no orders yet (insertion anomaly). */
export const newProduct: Product = {
  ProductID: "P6",
  ProductName: "Phone Stand",
  Category: "Accessories",
  UnitPrice: 499,
};

export const orders: Order[] = [
  {
    OrderID: "O101",
    OrderDate: "2026-01-05",
    CustomerID: "C1",
    items: [
      ["P1", 2],
      ["P2", 1],
    ],
  },
  {
    OrderID: "O102",
    OrderDate: "2026-01-07",
    CustomerID: "C2",
    items: [
      ["P2", 3],
      ["P3", 1],
    ],
  },
  {
    OrderID: "O103",
    OrderDate: "2026-01-09",
    CustomerID: "C1",
    items: [
      ["P4", 1],
      ["P2", 2],
    ],
  },
  {
    OrderID: "O104",
    OrderDate: "2026-01-12",
    CustomerID: "C3",
    items: [
      ["P1", 5],
      ["P5", 1],
    ],
  },
  { OrderID: "O105", OrderDate: "2026-01-15", CustomerID: "C2", items: [["P3", 2]] },
  { OrderID: "O106", OrderDate: "2026-01-18", CustomerID: "C4", items: [["P4", 1]] },
  {
    OrderID: "O107",
    OrderDate: "2026-01-20",
    CustomerID: "C1",
    items: [
      ["P2", 1],
      ["P5", 1],
    ],
  },
];

const customer = (id: string) => customers.find((c) => c.CustomerID === id)!;
const product = (id: string) => products.find((p) => p.ProductID === id)!;

/** The business rules, written as functional dependencies. */
export const orderFDsText = [
  "OrderID -> OrderDate, CustomerID",
  "CustomerID -> CustomerName, CustomerCity",
  "ProductID -> ProductName, Category, UnitPrice",
  "OrderID, ProductID -> Qty",
].join("\n");

function mustParse(text: string) {
  const r = parseFDs(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.fds;
}

/** Un-normalized sheet: one row per order, products crammed into one cell. */
export const ordersUnnormalized: Relation = {
  name: "OrdersSheet",
  attrs: ["OrderID", "OrderDate", "CustomerID", "CustomerName", "CustomerCity", "Products"],
  fds: mustParse(
    "OrderID -> OrderDate, CustomerID, CustomerName, CustomerCity, Products\nCustomerID -> CustomerName, CustomerCity",
  ),
  rows: orders.map((o): Row => {
    const c = customer(o.CustomerID);
    return {
      OrderID: o.OrderID,
      OrderDate: o.OrderDate,
      CustomerID: c.CustomerID,
      CustomerName: c.CustomerName,
      CustomerCity: c.CustomerCity,
      Products: o.items
        .map(([pid, qty]) => `${pid} ${product(pid).ProductName} ×${qty}`)
        .join(", "),
    };
  }),
};

/** 1NF sheet: one row per product in an order. Key {OrderID, ProductID}. */
export const orders1NF: Relation = {
  name: "Orders1NF",
  attrs: [
    "OrderID",
    "OrderDate",
    "CustomerID",
    "CustomerName",
    "CustomerCity",
    "ProductID",
    "ProductName",
    "Category",
    "UnitPrice",
    "Qty",
  ],
  fds: mustParse(orderFDsText),
  rows: orders.flatMap((o) =>
    o.items.map(([pid, qty]): Row => ({
      OrderID: o.OrderID,
      OrderDate: o.OrderDate,
      ...customer(o.CustomerID),
      ...product(pid),
      Qty: qty,
    })),
  ),
};

/** Target design after 3NF (used for golden tests and the StoreMap). */
export const ordersFinalSchema = [
  {
    name: "Customers",
    attrs: ["CustomerID", "CustomerName", "CustomerCity"],
    pk: ["CustomerID"],
    fks: [],
  },
  {
    name: "Orders",
    attrs: ["OrderID", "OrderDate", "CustomerID"],
    pk: ["OrderID"],
    fks: [{ attrs: ["CustomerID"], references: "Customers" }],
  },
  {
    name: "Products",
    attrs: ["ProductID", "ProductName", "Category", "UnitPrice"],
    pk: ["ProductID"],
    fks: [],
  },
  {
    name: "OrderItems",
    attrs: ["OrderID", "ProductID", "Qty"],
    pk: ["OrderID", "ProductID"],
    fks: [
      { attrs: ["OrderID"], references: "Orders" },
      { attrs: ["ProductID"], references: "Products" },
    ],
  },
] as const;

/**
 * How staff expanded one item of the Products cell into columns ("P1 Pen ×2" →
 * ProductID, ProductName, Category, UnitPrice, Qty), looking the rest up in the catalogue.
 * Used with to1NF to turn ordersUnnormalized into orders1NF.
 */
export function expandOrderItem(item: string): Row {
  const m = /^(\S+)\s+(.+?)\s+×(\d+)$/.exec(item.trim());
  if (!m) throw new Error(`Can't read the order item "${item}".`);
  const p = product(m[1]);
  return { ...p, ProductName: m[2], Qty: Number(m[3]) };
}

/** Table names for decomposing the orders sheet (Orders, Customers, Products, OrderItems). */
export const orderTableNames = {
  names: {
    OrderID: "Orders",
    CustomerID: "Customers",
    ProductID: "Products",
    "OrderID, ProductID": "OrderItems",
  },
  remainderName: "OrderItems",
};
