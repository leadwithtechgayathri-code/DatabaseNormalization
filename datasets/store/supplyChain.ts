/**
 * Supply chain (CLAUDE.md §8.7). Business rule: if a supplier supplies a product, the
 * supplier serves a warehouse, and that warehouse stocks the product, then the supplier
 * ships that product to that warehouse. That is the join dependency
 * *(Supplier, Product; Product, Warehouse; Supplier, Warehouse).
 * Any two of the three tables joined invent rows; all three give back the original.
 */
import { relation } from "../make";

export const supplyChain = {
  ...relation("Shipping", ["Supplier", "Product", "Warehouse"], ``, [
    { Supplier: "Kongu Traders", Product: "Pen", Warehouse: "Chennai" },
    { Supplier: "Kongu Traders", Product: "Notebook", Warehouse: "Coimbatore" },
    { Supplier: "Malabar Supplies", Product: "Pen", Warehouse: "Coimbatore" },
    { Supplier: "Kongu Traders", Product: "Pen", Warehouse: "Coimbatore" },
  ]),
  jds: [
    {
      parts: [
        ["Supplier", "Product"],
        ["Product", "Warehouse"],
        ["Supplier", "Warehouse"],
      ],
    },
  ],
};

export const supplyTableNames = {
  names: {
    "Supplier, Product": "SupplierProduct",
    "Product, Warehouse": "ProductWarehouse",
    "Supplier, Warehouse": "SupplierWarehouse",
  },
};
