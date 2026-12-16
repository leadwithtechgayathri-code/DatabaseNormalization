/**
 * Product reviews (CLAUDE.md §8.8), used for the AvgRating / ReviewCount summary columns
 * in Module 11. Customers and products are the orders sheet's.
 */
import { relation } from "../make";

export const reviews = relation(
  "Reviews",
  ["ReviewID", "ProductID", "CustomerID", "Rating", "ReviewDate"],
  `ReviewID -> ProductID, CustomerID, Rating, ReviewDate
   ProductID, CustomerID -> ReviewID`,
  [
    { ReviewID: "R1", ProductID: "P2", CustomerID: "C1", Rating: 5, ReviewDate: "2026-01-10" },
    { ReviewID: "R2", ProductID: "P2", CustomerID: "C2", Rating: 4, ReviewDate: "2026-01-12" },
    { ReviewID: "R3", ProductID: "P3", CustomerID: "C2", Rating: 3, ReviewDate: "2026-01-16" },
    { ReviewID: "R4", ProductID: "P1", CustomerID: "C3", Rating: 4, ReviewDate: "2026-01-14" },
    { ReviewID: "R5", ProductID: "P4", CustomerID: "C4", Rating: 5, ReviewDate: "2026-01-22" },
    { ReviewID: "R6", ProductID: "P5", CustomerID: "C3", Rating: 2, ReviewDate: "2026-01-15" },
    { ReviewID: "R7", ProductID: "P4", CustomerID: "C1", Rating: 4, ReviewDate: "2026-01-25" },
  ],
);
