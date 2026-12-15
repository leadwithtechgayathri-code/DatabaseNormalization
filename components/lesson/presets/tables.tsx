"use client";

import { useMemo, useState } from "react";
import { AnimatedTable } from "@/components/viz/AnimatedTable";
import { AnomalySimulator, type AnomalyTab } from "@/components/viz/AnomalySimulator";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { ToneBadge } from "@/components/ui/ToneBadge";
import { getDataset, type DatasetName } from "@/datasets/registry";
import {
  newProduct,
  orders1NF,
  ordersFinalSchema,
  ordersUnnormalized,
} from "@/datasets/store/orders";
import { detectAnomalies } from "@/engine/anomalies";
import { candidateKeys } from "@/engine/keys";
import { check1NF } from "@/engine/normalForms";
import { projectRows } from "@/engine/integrity";
import type { Relation, Row, Tone } from "@/engine/types";

/** Any dataset as a table, with its primary key marked. */
export function DatasetTable({ dataset, caption }: { dataset: DatasetName; caption?: string }) {
  const rel = getDataset(dataset);
  const pk = useMemo(() => candidateKeys(rel).result[0], [rel]);
  return (
    <AnimatedTable
      caption={caption ?? rel.name}
      attrs={rel.attrs}
      rows={rel.rows ?? []}
      pk={pk}
      summary={`${rel.rows?.length ?? 0} rows`}
    />
  );
}

/** 0.1 — click to see what a row, a column and a cell are. */
export function TableAnatomy() {
  const products = useMemo(
    () => projectRows(orders1NF.rows!, ["ProductID", "ProductName", "Category", "UnitPrice"]),
    [],
  );
  const attrs = ["ProductID", "ProductName", "Category", "UnitPrice"];
  const [part, setPart] = useState<"row" | "column" | "cell" | null>(null);
  const row = 1;
  const col = "UnitPrice";
  const text = {
    row: `A row is one thing the table describes. Row 2 is the product ${products[row].ProductName}: its ID, name, category and price, side by side.`,
    column: `A column is one kind of fact that every row has. The ${col} column holds a price for every product.`,
    cell: `A cell is where one row meets one column: the ${col} of ${products[row].ProductName} is ₹${products[row][col]}.`,
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Highlight a part of the table">
        {(["row", "column", "cell"] as const).map((p) => (
          <Button
            key={p}
            aria-pressed={part === p}
            onClick={() => setPart(p)}
            className="aria-pressed:border-accent aria-pressed:bg-accent/10"
          >
            Show a {p}
          </Button>
        ))}
      </div>
      <AnimatedTable
        caption="QuantixKart's products"
        attrs={attrs}
        rows={products}
        attrTones={part === "column" ? { [col]: "info" } : {}}
        rowTones={part === "row" ? { [row]: "info" } : {}}
        cellTones={part === "cell" ? { [`${row}:${col}`]: "info" } : {}}
      />
      <p className="min-h-12 text-[0.95rem]" aria-live="polite">
        {part ? text[part] : "Pick a part of the table to highlight it."}
      </p>
    </div>
  );
}

/** The store's orders sheet: the original export, or one row per product ordered. */
export function OrdersSheet({
  stage = "1nf",
  highlight,
}: {
  stage?: "sheet" | "1nf";
  highlight?: "product" | "customer" | "lists";
}) {
  if (stage === "sheet") {
    const rows = ordersUnnormalized.rows!;
    const lists = highlight === "lists" ? check1NF(rows, ordersUnnormalized.attrs).nonAtomic : [];
    return (
      <AnimatedTable
        caption="QuantixKart's original export: one row per order"
        attrs={ordersUnnormalized.attrs}
        rows={rows}
        cellTones={Object.fromEntries(
          lists.map((c) => [`${c.row}:${c.attr}`, "violation" as const]),
        )}
        summary={`${rows.length} rows`}
      />
    );
  }
  const rows = orders1NF.rows!;
  const cellTones: Record<string, Tone> = {};
  if (highlight === "product")
    rows.forEach((r, i) => {
      if (r.ProductID === "P2")
        for (const a of ["ProductID", "ProductName", "Category", "UnitPrice"])
          cellTones[`${i}:${a}`] = "violation";
    });
  if (highlight === "customer")
    rows.forEach((r, i) => {
      if (r.CustomerID === "C1")
        for (const a of ["CustomerID", "CustomerName", "CustomerCity"])
          cellTones[`${i}:${a}`] = "violation";
    });
  return (
    <AnimatedTable
      caption="QuantixKart's orders sheet: one row per product ordered"
      attrs={orders1NF.attrs}
      rows={rows}
      cellTones={cellTones}
      summary={`${rows.length} rows`}
    />
  );
}

/** The anomaly simulator on the orders sheet. */
export function OrdersAnomalies({
  tabs,
  initialTab,
}: {
  tabs?: AnomalyTab[];
  initialTab?: AnomalyTab;
}) {
  return (
    <AnomalySimulator
      relation={orders1NF}
      insertExample={{ ...newProduct }}
      updateAttr="UnitPrice"
      deleteLhs={["CustomerID"]}
      tabs={tabs}
      initialTab={initialTab ?? tabs?.[0]}
    />
  );
}

/** The anomaly simulator on any dataset (used by Try-it-elsewhere answers). */
export function DatasetAnomalies({ dataset, tabs }: { dataset: DatasetName; tabs?: AnomalyTab[] }) {
  return <AnomalySimulator relation={getDataset(dataset)} tabs={tabs} />;
}

/** 0.6 — a preview of where the course ends up: four clean tables, nothing repeated. */
export function OrdersFinalPreview() {
  const before = useMemo(() => detectAnomalies(orders1NF).result.totalRedundantCells, []);
  const tables = useMemo(
    () =>
      ordersFinalSchema.map((t) => {
        const attrs = [...t.attrs];
        const rel: Relation = {
          name: t.name,
          attrs,
          fds: orders1NF.fds.filter((fd) =>
            [...fd.lhs, ...fd.rhs].every((a) => (attrs as string[]).includes(a)),
          ),
          rows: projectRows(orders1NF.rows!, attrs),
        };
        return { t, rel, repeated: detectAnomalies(rel).result.totalRedundantCells };
      }),
    [],
  );
  const after = tables.reduce((n, x) => n + x.repeated, 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Repeated cells now (one big sheet)" value={before} tone="violation" />
        <Stat label="Repeated cells after normalizing" value={after} tone="fixed" />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {tables.map(({ t, rel }) => (
          <AnimatedTable
            key={t.name}
            caption={t.name}
            attrs={rel.attrs}
            rows={rel.rows as Row[]}
            pk={[...t.pk]}
            fks={t.fks.flatMap((f) => [...f.attrs])}
          />
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: Tone }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-3">
      <ToneBadge tone={tone} />
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

/** 1.1 — relation vocabulary computed from a real table. */
const anatomyAttrs = ["CustomerID", "CustomerName", "CustomerCity"];

export function RelationAnatomy() {
  const attrs = anatomyAttrs;
  const rows = useMemo(() => projectRows(orders1NF.rows!, attrs), [attrs]);
  const domains: Record<string, string> = {
    CustomerID: "IDs like C1, C2, … (text)",
    CustomerName: "people's names (text)",
    CustomerCity: "Indian city names (text)",
  };
  return (
    <div className="space-y-3">
      <AnimatedTable caption="Customers (a relation)" attrs={attrs} rows={rows} />
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <Def term="Degree (number of attributes)" value={String(attrs.length)} />
        <Def term="Cardinality (number of tuples)" value={String(rows.length)} />
      </dl>
      <div className="text-sm">
        <p className="font-semibold">Domains</p>
        <ul className="mt-1 space-y-1">
          {attrs.map((a) => (
            <li key={a}>
              <code className="font-mono">{a}</code>: {domains[a]}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Def({ term, value }: { term: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2 p-3">
      <dt className="text-muted">{term}</dt>
      <dd className="text-2xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

/** 1.2 — which cells are not atomic? */
export function AtomicCheck() {
  const [fixed, setFixed] = useState(false);
  const report = useMemo(() => check1NF(ordersUnnormalized.rows!, ordersUnnormalized.attrs), []);
  return (
    <div className="space-y-3">
      {fixed ? <OrdersSheet stage="1nf" /> : <OrdersSheet stage="sheet" highlight="lists" />}
      {fixed ? (
        <Callout tone="fixed" title="One value per cell">
          Each row now holds one product of one order, so every cell has a single value. The sheet
          grew from {ordersUnnormalized.rows!.length} to {orders1NF.rows!.length} rows.
        </Callout>
      ) : (
        <Callout tone="violation" title={`${report.nonAtomic.length} cells hold a list`}>
          For example &ldquo;{report.nonAtomic[0]?.value}&rdquo; packs{" "}
          {report.nonAtomic[0]?.parts.length} products into one cell. You can&apos;t sort, filter or
          total these lists reliably.
        </Callout>
      )}
      <Button onClick={() => setFixed((f) => !f)}>
        {fixed ? "Show the original export" : "Give every product its own row"}
      </Button>
    </div>
  );
}
