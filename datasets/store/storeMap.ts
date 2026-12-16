/**
 * How the QuantixKart database looks at each point of the course (CLAUDE.md §7.13).
 * Each stage lists tables with their PK and FKs. Later releases add stages
 * (shipments, account managers, variants, capstone).
 */
import { normalizeSchema } from "@/engine/pipeline";
import { orders1NF, ordersFinalSchema, ordersUnnormalized } from "./orders";
import { capstoneTableNames, storeCapstone } from "./storeCapstone";

export interface MapTable {
  name: string;
  attrs: string[];
  pk: string[];
  fks: { attrs: string[]; references: string }[];
}

export interface StoreStage {
  id: string;
  label: string;
  /** Module where this stage first appears. */
  module: number;
  /** Lesson within that module (default 1). */
  lesson?: number;
  tables: MapTable[];
}

const final = ordersFinalSchema.map((t) => ({
  name: t.name,
  attrs: [...t.attrs],
  pk: [...t.pk],
  fks: t.fks.map((f) => ({ attrs: [...f.attrs], references: f.references })),
}));

/** Module 7.3: shipments split by 3NF synthesis. */
const shipping: MapTable[] = [
  {
    name: "Shipments",
    attrs: ["ShipmentID", "OrderID", "CourierID", "Pincode", "ShippedDate"],
    pk: ["ShipmentID"],
    fks: [
      { attrs: ["OrderID"], references: "Orders" },
      { attrs: ["CourierID"], references: "Couriers" },
      { attrs: ["Pincode"], references: "Pincodes" },
    ],
  },
  {
    name: "Couriers",
    attrs: ["CourierID", "CourierName", "CourierPhone"],
    pk: ["CourierID"],
    fks: [],
  },
  { name: "Pincodes", attrs: ["Pincode", "City", "State"], pk: ["Pincode"], fks: [] },
];

/** Module 8.3: the B2B account managers after BCNF. */
const b2b: MapTable[] = [
  {
    name: "ManagerCategory",
    attrs: ["AccountManager", "Category"],
    pk: ["AccountManager"],
    fks: [],
  },
  {
    name: "CustomerManager",
    attrs: ["CustomerID", "AccountManager"],
    pk: ["CustomerID", "AccountManager"],
    fks: [{ attrs: ["AccountManager"], references: "ManagerCategory" }],
  },
];

/** Module 10.2: product colours and sizes after 4NF. */
const variants: MapTable[] = [
  {
    name: "ProductColors",
    attrs: ["ProductID", "Color"],
    pk: ["ProductID", "Color"],
    fks: [{ attrs: ["ProductID"], references: "Products" }],
  },
  {
    name: "ProductSizes",
    attrs: ["ProductID", "Size"],
    pk: ["ProductID", "Size"],
    fks: [{ attrs: ["ProductID"], references: "Products" }],
  },
];

/** Module 10.3: the supplier–product–warehouse rule after 5NF. */
const supply: MapTable[] = [
  { name: "SupplierProduct", attrs: ["Supplier", "Product"], pk: ["Supplier", "Product"], fks: [] },
  {
    name: "ProductWarehouse",
    attrs: ["Product", "Warehouse"],
    pk: ["Product", "Warehouse"],
    fks: [],
  },
  {
    name: "SupplierWarehouse",
    attrs: ["Supplier", "Warehouse"],
    pk: ["Supplier", "Warehouse"],
    fks: [],
  },
];

export const storeStages: StoreStage[] = [
  {
    id: "sheet",
    label: "One messy sheet",
    module: 0,
    tables: [
      { name: ordersUnnormalized.name, attrs: ordersUnnormalized.attrs, pk: ["OrderID"], fks: [] },
    ],
  },
  {
    id: "1nf",
    label: "One sheet, one value per cell (1NF)",
    module: 5,
    tables: [
      { name: orders1NF.name, attrs: orders1NF.attrs, pk: ["OrderID", "ProductID"], fks: [] },
    ],
  },
  {
    id: "2nf",
    label: "Three tables (2NF)",
    module: 6,
    tables: [
      {
        name: "Orders",
        attrs: ["OrderID", "OrderDate", "CustomerID", "CustomerName", "CustomerCity"],
        pk: ["OrderID"],
        fks: [],
      },
      final[2],
      final[3],
    ],
  },
  { id: "3nf", label: "Four tables (3NF)", module: 7, tables: final },
  {
    id: "shipments",
    label: "Orders + shipments (3NF)",
    module: 7,
    lesson: 3,
    tables: [...final, ...shipping],
  },
  {
    id: "b2b",
    label: "Orders, shipments and B2B managers (BCNF)",
    module: 8,
    lesson: 3,
    tables: [...final, ...shipping, ...b2b],
  },
  {
    id: "variants",
    label: "+ product colours and sizes (4NF)",
    module: 10,
    lesson: 2,
    tables: [...final, ...shipping, ...b2b, ...variants],
  },
  {
    id: "supply",
    label: "+ suppliers and warehouses (5NF)",
    module: 10,
    lesson: 3,
    tables: [...final, ...shipping, ...b2b, ...variants, ...supply],
  },
  {
    id: "denormalized",
    label: "+ reviews and summary columns (denormalized on purpose)",
    module: 11,
    lesson: 2,
    tables: [
      ...final.map((t) =>
        t.name === "Orders"
          ? { ...t, attrs: [...t.attrs, "OrderTotal"] }
          : t.name === "Products"
            ? { ...t, attrs: [...t.attrs, "AvgRating", "ReviewCount"] }
            : t,
      ),
      {
        name: "Reviews",
        attrs: ["ReviewID", "ProductID", "CustomerID", "Rating", "ReviewDate"],
        pk: ["ReviewID"],
        fks: [
          { attrs: ["ProductID"], references: "Products" },
          { attrs: ["CustomerID"], references: "Customers" },
        ],
      },
      ...shipping,
      ...b2b,
      ...variants,
      ...supply,
    ],
  },
  {
    id: "capstone",
    label: "The whole store, rebuilt from one export (capstone)",
    module: 12,
    tables: normalizeSchema(storeCapstone, capstoneTableNames).result.relations.map((t) => ({
      name: t.name,
      attrs: [...t.attrs],
      pk: [...t.pk],
      fks: t.fks.map((f) => ({ attrs: [...f.attrs], references: f.references })),
    })),
  },
];

const at = (module: number, lesson = 1) => module * 100 + lesson;

/** The latest stage reached at a given module (and lesson). */
export const stageForModule = (module: number, lesson = 99) =>
  [...storeStages].reverse().find((s) => at(s.module, s.lesson) <= at(module, lesson)) ??
  storeStages[0];
