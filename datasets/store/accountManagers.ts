/**
 * B2B account managers (CLAUDE.md §8.4). Rule: each B2B customer gets one account
 * manager per product category; each account manager handles only one category.
 * Two candidate keys → used for "several candidate keys" (4.3) and 3NF vs BCNF (8.2).
 */
import { relation } from "../make";

export const accountManagers = relation(
  "AccountManagers",
  ["CustomerID", "Category", "AccountManager"],
  `CustomerID, Category -> AccountManager
   AccountManager -> Category`,
  [
    { CustomerID: "B1", Category: "Stationery", AccountManager: "Kavya" },
    { CustomerID: "B1", Category: "Electronics", AccountManager: "Vikram" },
    { CustomerID: "B2", Category: "Stationery", AccountManager: "Anitha" },
    { CustomerID: "B2", Category: "Electronics", AccountManager: "Vikram" },
    { CustomerID: "B3", Category: "Stationery", AccountManager: "Kavya" },
  ],
);
