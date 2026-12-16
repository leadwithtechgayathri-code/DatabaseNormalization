import { describe, expect, it } from "vitest";
import {
  createTableSQL,
  insertSQL,
  orderForCreate,
  quoteIdent,
  rebuildSQL,
  rowCountsSQL,
  schemaSQL,
  spuriousRowsSQL,
  sqlLiteral,
  sqlType,
  synthesize3NF,
} from "@/engine";
import { orderTableNames, orders1NF } from "@/datasets/store/orders";

describe("sql helpers", () => {
  it("quotes identifiers and literals safely", () => {
    expect(quoteIdent("Order")).toBe('"Order"');
    expect(quoteIdent('a"b')).toBe('"a""b"');
    expect(sqlLiteral("O'Brien")).toBe("'O''Brien'");
    expect(sqlLiteral(null)).toBe("NULL");
    expect(sqlLiteral(60)).toBe("60");
  });
  it("picks a column type from the sample values", () => {
    expect(sqlType([1, 2, null])).toBe("INTEGER");
    expect(sqlType([1.5, 2])).toBe("REAL");
    expect(sqlType(["P1", 2])).toBe("TEXT");
    expect(sqlType([])).toBe("TEXT");
  });
});

describe("schema SQL for the orders 3NF design", () => {
  const tables = synthesize3NF(orders1NF, orderTableNames).result.relations;

  it("creates referenced tables first", () => {
    expect(orderForCreate(tables).map((t) => t.name)).toEqual([
      "Customers",
      "Orders",
      "Products",
      "OrderItems",
    ]);
  });

  it("writes keys and foreign keys", () => {
    const items = tables.find((t) => t.name === "OrderItems")!;
    const sql = createTableSQL(items, tables);
    expect(sql).toContain('PRIMARY KEY ("OrderID", "ProductID")');
    expect(sql).toContain('FOREIGN KEY ("OrderID") REFERENCES "Orders" ("OrderID")');
    expect(sql).toContain('"Qty" INTEGER');
  });

  it("inserts every row, and nothing for an empty table", () => {
    const products = tables.find((t) => t.name === "Products")!;
    expect(insertSQL(products).match(/\('P\d'/g)).toHaveLength(products.rows!.length);
    expect(insertSQL({ name: "E", attrs: ["A"], rows: [] })).toBe("");
  });

  it("puts all CREATEs before the INSERTs", () => {
    const sql = schemaSQL(tables);
    expect(sql.lastIndexOf("CREATE TABLE")).toBeLessThan(sql.indexOf("INSERT INTO"));
    expect(schemaSQL(tables, { withRows: false })).not.toContain("INSERT");
  });

  it("rebuilds with a natural join and counts rows", () => {
    const q = rebuildSQL(tables, orders1NF.attrs, ["OrderID", "ProductID"]);
    expect(q).toContain('NATURAL JOIN "OrderItems"');
    expect(q).toMatch(/ORDER BY "OrderID", "ProductID";$/);
    expect(rowCountsSQL(tables)).toContain("UNION ALL");
    expect(spuriousRowsSQL(tables, ["OrderID"], "Orders1NF")).toMatch(
      /NATURAL JOIN[\s\S]*EXCEPT\nSELECT "OrderID" FROM "Orders1NF";$/,
    );
  });
});
