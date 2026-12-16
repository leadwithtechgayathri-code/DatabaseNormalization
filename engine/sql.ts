/**
 * SQL text for a schema (CLAUDE.md §7.10, §9 Module 12): CREATE TABLE with primary and
 * foreign keys, INSERTs for sample rows, and the natural join that rebuilds the original.
 * Written for SQLite (sql.js) but kept to standard SQL.
 */
import type { ForeignKey } from "./decompose";
import type { Attr, Cell, Row } from "./types";

export interface SQLTable {
  name: string;
  attrs: Attr[];
  /** Primary key columns (empty = none declared). */
  pk?: Attr[];
  fks?: ForeignKey[];
  rows?: Row[];
}

/** Always quote identifiers, so names like "Order" or "Group" are safe. */
export const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`;

/** SQL literal for a cell: NULL, a number, or a quoted string. */
export function sqlLiteral(v: Cell | undefined): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  return `'${String(v).replace(/'/g, "''")}'`;
}

/** Column type from the sample values: INTEGER, REAL or TEXT. */
export function sqlType(values: (Cell | undefined)[]): "INTEGER" | "REAL" | "TEXT" {
  const present = values.filter((v) => v !== null && v !== undefined);
  if (present.length && present.every((v) => typeof v === "number"))
    return present.every((v) => Number.isInteger(v)) ? "INTEGER" : "REAL";
  return "TEXT";
}

const list = (attrs: Attr[]) => attrs.map(quoteIdent).join(", ");

/** CREATE TABLE for one table. `all` lets a foreign key name the referenced key columns. */
export function createTableSQL(t: SQLTable, all: SQLTable[] = []): string {
  const pk = t.pk ?? [];
  const lines = t.attrs.map((a) => {
    const type = sqlType((t.rows ?? []).map((r) => r[a]));
    return `  ${quoteIdent(a)} ${type}${pk.includes(a) ? " NOT NULL" : ""}`;
  });
  if (pk.length) lines.push(`  PRIMARY KEY (${list(pk)})`);
  for (const fk of t.fks ?? []) {
    const target = all.find((o) => o.name === fk.references);
    const cols = target?.pk?.length ? target.pk : fk.attrs;
    lines.push(
      `  FOREIGN KEY (${list(fk.attrs)}) REFERENCES ${quoteIdent(fk.references)} (${list(cols)})`,
    );
  }
  return `CREATE TABLE ${quoteIdent(t.name)} (\n${lines.join(",\n")}\n);`;
}

/** INSERT for a table's rows (empty string when there are none). */
export function insertSQL(t: SQLTable): string {
  const rows = t.rows ?? [];
  if (!rows.length) return "";
  const values = rows.map((r) => `  (${t.attrs.map((a) => sqlLiteral(r[a])).join(", ")})`);
  return `INSERT INTO ${quoteIdent(t.name)} (${list(t.attrs)}) VALUES\n${values.join(",\n")};`;
}

/**
 * Tables ordered so each comes after the tables it references (needed when foreign keys
 * are enforced). Cycles, if any, keep their original order.
 */
export function orderForCreate(tables: SQLTable[]): SQLTable[] {
  const done: SQLTable[] = [];
  const visiting = new Set<string>();
  const visit = (t: SQLTable) => {
    if (done.includes(t) || visiting.has(t.name)) return;
    visiting.add(t.name);
    for (const fk of t.fks ?? []) {
      const ref = tables.find((o) => o.name === fk.references);
      if (ref) visit(ref);
    }
    visiting.delete(t.name);
    done.push(t);
  };
  tables.forEach(visit);
  return done;
}

/** The whole schema: CREATE TABLEs (in dependency order), then the INSERTs. */
export function schemaSQL(tables: SQLTable[], { withRows = true } = {}): string {
  const ordered = orderForCreate(tables);
  const creates = ordered.map((t) => createTableSQL(t, tables));
  const inserts = withRows ? ordered.map(insertSQL).filter(Boolean) : [];
  return [...creates, ...inserts].join("\n\n");
}

/**
 * SELECT that joins the tables back on their shared columns (NATURAL JOIN) and returns the
 * original columns, without duplicates, sorted like the original key.
 */
export function rebuildSQL(tables: SQLTable[], attrs: Attr[], orderBy: Attr[] = attrs): string {
  const from = tables.map((t) => quoteIdent(t.name)).join("\n  NATURAL JOIN ");
  return `SELECT DISTINCT ${list(attrs)}\nFROM ${from}\nORDER BY ${list(orderBy)};`;
}

/** SELECT COUNT(*) for each table, as one query with a row per table. */
export function rowCountsSQL(tables: SQLTable[]): string {
  return tables
    .map(
      (t) =>
        `SELECT '${t.name.replace(/'/g, "''")}' AS "Table", COUNT(*) AS "Rows" FROM ${quoteIdent(t.name)}`,
    )
    .join("\nUNION ALL\n")
    .concat(";");
}

/** Rows the rebuilt join has that the original table doesn't (EXCEPT). */
export function spuriousRowsSQL(tables: SQLTable[], attrs: Attr[], original: string): string {
  const from = tables.map((t) => quoteIdent(t.name)).join(" NATURAL JOIN ");
  return `SELECT DISTINCT ${list(attrs)} FROM ${from}\nEXCEPT\nSELECT ${list(attrs)} FROM ${quoteIdent(original)};`;
}
