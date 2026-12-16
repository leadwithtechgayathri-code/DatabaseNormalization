/**
 * Product variants (CLAUDE.md §8.6). Business rule: a product's colours and sizes are
 * independent — every colour comes in every size. Key = all three columns (BCNF), but
 * ProductID →→ Color and ProductID →→ Size break 4NF.
 */
import { parseMVDs } from "@/engine/parse";
import { relation } from "../make";

const mvds = parseMVDs("ProductID ->> Color\nProductID ->> Size");
if (!mvds.ok) throw new Error(mvds.error.message);

export const productVariants = {
  ...relation("ProductVariants", ["ProductID", "Color", "Size"], ``, [
    { ProductID: "P4", Color: "Black", Size: "20 L" },
    { ProductID: "P4", Color: "Black", Size: "30 L" },
    { ProductID: "P4", Color: "Navy", Size: "20 L" },
    { ProductID: "P4", Color: "Navy", Size: "30 L" },
    { ProductID: "P3", Color: "Steel", Size: "500 ml" },
    { ProductID: "P3", Color: "Steel", Size: "1 L" },
    { ProductID: "P3", Color: "Blue", Size: "500 ml" },
    { ProductID: "P3", Color: "Blue", Size: "1 L" },
  ]),
  mvds: mvds.mvds,
};

/** 4NF table names. */
export const variantTableNames = {
  names: { "ProductID, Color": "ProductColors", "ProductID, Size": "ProductSizes" },
};
