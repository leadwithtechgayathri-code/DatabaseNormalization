/**
 * How the QuantixKart database looks at each point of the course (CLAUDE.md §7.13).
 * Each stage lists tables with their PK and FKs. Later releases add stages
 * (shipments, account managers, variants, capstone).
 */
import { orders1NF, ordersFinalSchema, ordersUnnormalized } from "./orders";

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
  tables: MapTable[];
}

const final = ordersFinalSchema.map((t) => ({
  name: t.name,
  attrs: [...t.attrs],
  pk: [...t.pk],
  fks: t.fks.map((f) => ({ attrs: [...f.attrs], references: f.references })),
}));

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
];

/** The latest stage reached by a given module. */
export const stageForModule = (module: number) =>
  [...storeStages].reverse().find((s) => s.module <= module) ?? storeStages[0];
