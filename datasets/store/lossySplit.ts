/**
 * Lossy vs lossless (CLAUDE.md §8.5). A small February orders sheet in which two customers
 * live in the same city. Splitting it on CustomerCity loses information: joining the
 * parts back invents orders. The 3NF split joins back exactly.
 */
import { relation } from "../make";

export const febOrders = relation(
  "FebOrders",
  ["OrderID", "OrderDate", "CustomerID", "CustomerName", "CustomerCity", "ProductID", "Qty"],
  `OrderID -> OrderDate, CustomerID
   CustomerID -> CustomerName, CustomerCity
   OrderID, ProductID -> Qty`,
  [
    {
      OrderID: "O108",
      OrderDate: "2026-02-02",
      CustomerID: "C1",
      CustomerName: "Priya Sharma",
      CustomerCity: "Coimbatore",
      ProductID: "P1",
      Qty: 3,
    },
    {
      OrderID: "O109",
      OrderDate: "2026-02-03",
      CustomerID: "C5",
      CustomerName: "Karthik Raja",
      CustomerCity: "Coimbatore",
      ProductID: "P3",
      Qty: 1,
    },
    {
      OrderID: "O110",
      OrderDate: "2026-02-04",
      CustomerID: "C2",
      CustomerName: "Arjun Kumar",
      CustomerCity: "Chennai",
      ProductID: "P2",
      Qty: 2,
    },
    {
      OrderID: "O111",
      OrderDate: "2026-02-06",
      CustomerID: "C1",
      CustomerName: "Priya Sharma",
      CustomerCity: "Coimbatore",
      ProductID: "P2",
      Qty: 1,
    },
  ],
);

/** The bad split: the only shared column, CustomerCity, decides nothing. */
export const lossyParts = [
  ["OrderID", "OrderDate", "CustomerCity"],
  ["CustomerCity", "CustomerID", "CustomerName", "ProductID", "Qty"],
];

/** The good (3NF) split. */
export const losslessParts = [
  ["OrderID", "OrderDate", "CustomerID"],
  ["CustomerID", "CustomerName", "CustomerCity"],
  ["OrderID", "ProductID", "Qty"],
];
