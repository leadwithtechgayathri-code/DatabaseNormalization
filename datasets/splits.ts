/** Named ways of splitting a table, so lessons can refer to them by name. */
import type { Attr } from "@/engine/types";
import type { DatasetName } from "./registry";
import { losslessParts, lossyParts } from "./store/lossySplit";
import { employeeProjectBadSplit } from "./elsewhere";

export interface NamedSplit {
  dataset: DatasetName;
  parts: { name: string; attrs: Attr[] }[];
}

export const splits = {
  /** §8.5: the bad split on CustomerCity. */
  febLossy: {
    dataset: "febOrders",
    parts: [
      { name: "OrderCities", attrs: lossyParts[0] },
      { name: "CityCustomers", attrs: lossyParts[1] },
    ],
  },
  /** The 3NF split of the same sheet. */
  febLossless: {
    dataset: "febOrders",
    parts: [
      { name: "Orders", attrs: losslessParts[0] },
      { name: "Customers", attrs: losslessParts[1] },
      { name: "OrderItems", attrs: losslessParts[2] },
    ],
  },
  /** A two-table split that takes Customers out (binary rule example). */
  febCustomers: {
    dataset: "febOrders",
    parts: [
      { name: "Customers", attrs: ["CustomerID", "CustomerName", "CustomerCity"] },
      { name: "OrderLines", attrs: ["OrderID", "OrderDate", "CustomerID", "ProductID", "Qty"] },
    ],
  },
  /** Module 9 "Try it elsewhere": the colleague's proposal. */
  employeeProjectBad: {
    dataset: "employeeProject",
    parts: [
      { name: "WhoWorks", attrs: employeeProjectBadSplit[0] },
      { name: "ProjectHours", attrs: employeeProjectBadSplit[1] },
    ],
  },
} satisfies Record<string, NamedSplit>;

export type SplitName = keyof typeof splits;
