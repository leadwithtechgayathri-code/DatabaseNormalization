/**
 * The capstone export (CLAUDE.md §8.9): the old system's "full export", which joins every
 * sheet the store kept — customers, addresses, coupons, payments, shipments, products,
 * categories, suppliers, product options (colours × sizes), warehouses and stock, order
 * lines, returns and ratings — into one 36-column sheet. One row per order line *and per
 * available colour × size of its product*, because the export joined the options sheet too.
 *
 * The rows are generated from the small sheets below, so every rule holds by construction.
 */
import { parseMVDs } from "@/engine/parse";
import type { Row } from "@/engine/types";
import { relation } from "../make";

const customers = {
  C1: {
    CustomerName: "Priya Sharma",
    CustomerEmail: "priya@example.com",
    CustomerPhone: "90000 00001",
  },
  C2: {
    CustomerName: "Arjun Kumar",
    CustomerEmail: "arjun@example.com",
    CustomerPhone: "90000 00002",
  },
  C3: {
    CustomerName: "Meera Iyer",
    CustomerEmail: "meera@example.com",
    CustomerPhone: "90000 00003",
  },
  C4: {
    CustomerName: "Rahul Nair",
    CustomerEmail: "rahul@example.com",
    CustomerPhone: "90000 00004",
  },
};
const pincodes = {
  "641018": { City: "Coimbatore", State: "Tamil Nadu" },
  "600002": { City: "Chennai", State: "Tamil Nadu" },
  "560001": { City: "Bengaluru", State: "Karnataka" },
  "625001": { City: "Madurai", State: "Tamil Nadu" },
};
const addresses = {
  A1: { AddressLine: "12 Race Course Road", Pincode: "641018" },
  A2: { AddressLine: "4 Anna Salai", Pincode: "600002" },
  A3: { AddressLine: "88 MG Road", Pincode: "560001" },
  A4: { AddressLine: "7 Town Hall Road", Pincode: "625001" },
  A5: { AddressLine: "21 Avinashi Road", Pincode: "641018" },
} as const;
const coupons = { NONE: 0, WELCOME10: 10, FEST15: 15 };
const categories = { CAT1: "Stationery", CAT2: "Kitchen", CAT3: "Bags", CAT4: "Electronics" };
const suppliers = {
  S1: { SupplierName: "Kovai Paper Mart", SupplierCity: "Coimbatore" },
  S2: { SupplierName: "Marina Steelware", SupplierCity: "Chennai" },
  S3: { SupplierName: "Garden City Bags", SupplierCity: "Bengaluru" },
  S4: { SupplierName: "Lumen Traders", SupplierCity: "Bengaluru" },
};
const products = {
  P1: { ProductName: "Pen", CategoryID: "CAT1", UnitPrice: 20, SupplierID: "S1" },
  P2: { ProductName: "Notebook", CategoryID: "CAT1", UnitPrice: 60, SupplierID: "S1" },
  P3: { ProductName: "Water Bottle", CategoryID: "CAT2", UnitPrice: 350, SupplierID: "S2" },
  P4: { ProductName: "Backpack", CategoryID: "CAT3", UnitPrice: 1200, SupplierID: "S3" },
  P5: { ProductName: "Desk Lamp", CategoryID: "CAT4", UnitPrice: 899, SupplierID: "S4" },
} as const;
/** Available colours and sizes — independent of each other (every colour in every size). */
const options: Record<keyof typeof products, { colors: string[]; sizes: string[] }> = {
  P1: { colors: ["Blue"], sizes: ["Standard"] },
  P2: { colors: ["Brown"], sizes: ["A5"] },
  P3: { colors: ["Steel", "Blue"], sizes: ["500 ml", "1 L"] },
  P4: { colors: ["Black", "Navy"], sizes: ["20 L", "30 L"] },
  P5: { colors: ["White"], sizes: ["Standard"] },
};
const warehouses = { W1: "Coimbatore", W2: "Chennai" };
const stock: Record<string, number> = {
  "P1 W1": 120,
  "P2 W1": 80,
  "P3 W2": 40,
  "P4 W1": 15,
  "P4 W2": 9,
  "P5 W2": 22,
};
const couriers = { K1: "SwiftShip", K2: "Coastline Couriers" };
const ratings: Record<string, number> = {
  "C1 P1": 4,
  "C1 P4": 5,
  "C1 P3": 3,
  "C2 P2": 4,
  "C2 P4": 4,
  "C3 P5": 2,
  "C3 P2": 5,
  "C4 P1": 4,
};

type Line = [
  product: keyof typeof products,
  qty: number,
  warehouse: keyof typeof warehouses,
  returned?: number,
];
const orders: {
  OrderID: string;
  OrderDate: string;
  CustomerID: keyof typeof customers;
  AddressID: keyof typeof addresses;
  CouponCode: keyof typeof coupons;
  PaymentID: string;
  PaymentMethod: string;
  PaidOn: string;
  ShipmentID: string;
  CourierID: keyof typeof couriers;
  ShippedDate: string;
  lines: Line[];
}[] = [
  {
    OrderID: "O201",
    OrderDate: "2026-03-02",
    CustomerID: "C1",
    AddressID: "A1",
    CouponCode: "WELCOME10",
    PaymentID: "PAY201",
    PaymentMethod: "UPI",
    PaidOn: "2026-03-02",
    ShipmentID: "SH201",
    CourierID: "K1",
    ShippedDate: "2026-03-03",
    lines: [
      ["P1", 2, "W1"],
      ["P4", 1, "W1"],
    ],
  },
  {
    OrderID: "O202",
    OrderDate: "2026-03-04",
    CustomerID: "C2",
    AddressID: "A2",
    CouponCode: "NONE",
    PaymentID: "PAY202",
    PaymentMethod: "Card",
    PaidOn: "2026-03-04",
    ShipmentID: "SH202",
    CourierID: "K2",
    ShippedDate: "2026-03-05",
    lines: [["P2", 3, "W1"]],
  },
  {
    OrderID: "O203",
    OrderDate: "2026-03-06",
    CustomerID: "C1",
    AddressID: "A5",
    CouponCode: "NONE",
    PaymentID: "PAY203",
    PaymentMethod: "UPI",
    PaidOn: "2026-03-06",
    ShipmentID: "SH203",
    CourierID: "K1",
    ShippedDate: "2026-03-07",
    lines: [["P3", 1, "W2"]],
  },
  {
    OrderID: "O204",
    OrderDate: "2026-03-09",
    CustomerID: "C3",
    AddressID: "A3",
    CouponCode: "NONE",
    PaymentID: "PAY204",
    PaymentMethod: "Cash on delivery",
    PaidOn: "2026-03-11",
    ShipmentID: "SH204",
    CourierID: "K2",
    ShippedDate: "2026-03-10",
    lines: [
      ["P5", 1, "W2", 1],
      ["P2", 2, "W1"],
    ],
  },
  {
    OrderID: "O205",
    OrderDate: "2026-03-12",
    CustomerID: "C2",
    AddressID: "A2",
    CouponCode: "FEST15",
    PaymentID: "PAY205",
    PaymentMethod: "Card",
    PaidOn: "2026-03-12",
    ShipmentID: "SH205",
    CourierID: "K2",
    ShippedDate: "2026-03-13",
    lines: [["P4", 1, "W2"]],
  },
  {
    OrderID: "O206",
    OrderDate: "2026-03-15",
    CustomerID: "C4",
    AddressID: "A4",
    CouponCode: "NONE",
    PaymentID: "PAY206",
    PaymentMethod: "UPI",
    PaidOn: "2026-03-15",
    ShipmentID: "SH206",
    CourierID: "K1",
    ShippedDate: "2026-03-16",
    lines: [["P1", 5, "W1"]],
  },
];

const rows: Row[] = orders.flatMap((o) =>
  o.lines.flatMap(([ProductID, Qty, WarehouseID, ReturnedQty = 0]) => {
    const a = addresses[o.AddressID];
    const p = products[ProductID];
    const opt = options[ProductID];
    return opt.colors.flatMap((Color) =>
      opt.sizes.map((Size) => ({
        OrderID: o.OrderID,
        OrderDate: o.OrderDate,
        CustomerID: o.CustomerID,
        ...customers[o.CustomerID],
        AddressID: o.AddressID,
        AddressLine: a.AddressLine,
        Pincode: a.Pincode,
        ...pincodes[a.Pincode],
        CouponCode: o.CouponCode,
        DiscountPct: coupons[o.CouponCode],
        PaymentID: o.PaymentID,
        PaymentMethod: o.PaymentMethod,
        PaidOn: o.PaidOn,
        ShipmentID: o.ShipmentID,
        CourierID: o.CourierID,
        CourierName: couriers[o.CourierID],
        ShippedDate: o.ShippedDate,
        ProductID,
        ProductName: p.ProductName,
        CategoryID: p.CategoryID,
        CategoryName: categories[p.CategoryID],
        UnitPrice: p.UnitPrice,
        SupplierID: p.SupplierID,
        ...suppliers[p.SupplierID],
        Color,
        Size,
        WarehouseID,
        WarehouseCity: warehouses[WarehouseID],
        StockQty: stock[`${ProductID} ${WarehouseID}`],
        Qty,
        ReturnedQty,
        Rating: ratings[`${o.CustomerID} ${ProductID}`],
      })),
    );
  }),
);

/** The store's business rules for the export, as the capstone lists them. */
export const capstoneRules = `OrderID -> OrderDate, CustomerID, AddressID, CouponCode, PaymentID, ShipmentID
CustomerID -> CustomerName, CustomerEmail, CustomerPhone
AddressID -> AddressLine, Pincode
Pincode -> City, State
CouponCode -> DiscountPct
PaymentID -> PaymentMethod, PaidOn
ShipmentID -> CourierID, ShippedDate
CourierID -> CourierName
ProductID -> ProductName, CategoryID, UnitPrice, SupplierID
CategoryID -> CategoryName
SupplierID -> SupplierName, SupplierCity
WarehouseID -> WarehouseCity
ProductID, WarehouseID -> StockQty
OrderID, ProductID -> Qty, WarehouseID, ReturnedQty
CustomerID, ProductID -> Rating`;

const mvds = parseMVDs("ProductID ->> Color\nProductID ->> Size");
if (!mvds.ok) throw new Error(mvds.error.message);

export const storeCapstone = {
  ...relation("StoreExport", Object.keys(rows[0]), capstoneRules, rows),
  mvds: mvds.mvds,
};

/** Table names for the normalized store, by determinant. */
export const capstoneTableNames = {
  names: {
    OrderID: "Orders",
    CustomerID: "Customers",
    AddressID: "Addresses",
    Pincode: "Pincodes",
    CouponCode: "Coupons",
    PaymentID: "Payments",
    ShipmentID: "Shipments",
    CourierID: "Couriers",
    ProductID: "Products",
    CategoryID: "Categories",
    SupplierID: "Suppliers",
    WarehouseID: "Warehouses",
    "ProductID, WarehouseID": "Inventory",
    "OrderID, ProductID": "OrderItems",
    "CustomerID, ProductID": "Ratings",
    "ProductID, Color": "ProductColors",
    "ProductID, Size": "ProductSizes",
  },
  keyName: "LineOptions",
};
