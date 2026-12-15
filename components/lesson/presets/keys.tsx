"use client";

import { useMemo, useState } from "react";
import { AnimatedTable } from "@/components/viz/AnimatedTable";
import { AttrChips } from "@/components/viz/AttrChips";
import { KeyFinder } from "@/components/viz/KeyFinder";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { getDataset, type DatasetName } from "@/datasets/registry";
import { orders1NF } from "@/datasets/store/orders";
import { candidateKeys, isSuperkey, primeAttributes } from "@/engine/keys";
import { findOrphans, projectRows, referencingRows } from "@/engine/integrity";
import { closureSet } from "@/engine/closure";
import type { Attr, Row } from "@/engine/types";
import { fmtSet, inOrder } from "@/engine/util";

/** The first two rows that share the same values for `attrs` (empty if none). */
function firstClash(attrs: Attr[], rows: Row[]): number[] {
  if (!attrs.length) return [];
  const seen = new Map<string, number>();
  for (let i = 0; i < rows.length; i++) {
    const k = attrs.map((a) => String(rows[i][a])).join("|");
    const prev = seen.get(k);
    if (prev !== undefined) return [prev, i];
    seen.set(k, i);
  }
  return [];
}

/**
 * 1.3 / 1.4 / 4.1 — pick columns and find out: unique in this data? a superkey by the
 * store's rules? minimal (a candidate key)?
 */
export function KeyExplorer({
  dataset,
  showData = true,
}: {
  dataset: DatasetName;
  showData?: boolean;
}) {
  const rel = getDataset(dataset);
  const [picked, setPicked] = useState<Attr[]>([]);
  const keys = useMemo(() => candidateKeys(rel).result, [rel]);
  const [primary, setPrimary] = useState(0);
  const rows = rel.rows ?? [];

  const sel = inOrder(picked, rel.attrs);
  const superkey = sel.length > 0 && isSuperkey(sel, rel);
  const reach = inOrder(closureSet(sel, rel.fds), rel.attrs);
  const isCandidate =
    superkey && keys.some((k) => k.length === sel.length && k.every((a) => sel.includes(a)));
  const containedKey = keys.find((k) => k.every((a) => sel.includes(a)));
  const dupes = firstClash(sel, rows);

  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <fieldset>
        <legend className="text-sm font-semibold">Pick columns to test as a key</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {rel.attrs.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={picked.includes(a)}
              onClick={() =>
                setPicked(picked.includes(a) ? picked.filter((x) => x !== a) : [...picked, a])
              }
              className="rounded-full border border-border-strong px-3 py-1 font-mono text-xs hover:bg-surface-2 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent"
            >
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      {sel.length > 0 && (
        <div className="space-y-2" aria-live="polite">
          {showData && rows.length > 0 && (
            <Callout
              tone={dupes.length ? "violation" : "fixed"}
              title={dupes.length ? "Repeats in this data" : "Unique in this data"}
            >
              {dupes.length
                ? `Rows ${dupes[0] + 1} and ${dupes[1] + 1} have the same ${fmtSet(sel)}, so it can't pick out one row.`
                : `No two sample rows share the same ${fmtSet(sel)}. (Data alone can't promise this forever — the business rules decide.)`}
            </Callout>
          )}
          <Callout
            tone={superkey ? "fixed" : "violation"}
            title={superkey ? "Superkey ✓" : "Not a superkey"}
          >
            By the store&apos;s rules, {fmtSet(sel)} determines {fmtSet(reach)}.{" "}
            {superkey
              ? "That's every column, so it identifies a row."
              : "Some columns are missing, so two rows could share it."}
          </Callout>
          {superkey && (
            <Callout
              tone={isCandidate ? "key" : "info"}
              title={isCandidate ? "Candidate key ✓" : "Superkey, but not minimal"}
            >
              {isCandidate
                ? `Remove any one column and it stops being a superkey, so ${fmtSet(sel)} is a candidate key.`
                : `${fmtSet(containedKey!)} inside it is already a key, so the extra columns aren't needed.`}
            </Callout>
          )}
        </div>
      )}

      {keys.length > 1 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">
            This table has {keys.length} candidate keys. Choose the primary key:
          </p>
          <div className="flex flex-wrap gap-2">
            {keys.map((k, i) => (
              <Button
                key={k.join()}
                aria-pressed={i === primary}
                onClick={() => setPrimary(i)}
                className="aria-pressed:border-pk aria-pressed:bg-pk/10"
              >
                <code className="font-mono text-xs">{fmtSet(k)}</code>
              </Button>
            ))}
          </div>
          <p className="text-sm text-muted">
            Primary key: <code className="font-mono">{fmtSet(keys[primary])}</code>. Alternate key
            {keys.length > 2 ? "s" : ""}:{" "}
            {keys
              .filter((_, i) => i !== primary)
              .map(fmtSet)
              .join(", ")}
            .
          </p>
        </div>
      )}

      {showData && rows.length > 0 && (
        <AnimatedTable
          caption={rel.name}
          attrs={rel.attrs}
          rows={rows}
          pk={keys[primary]}
          attrTones={Object.fromEntries(sel.map((a) => [a, "info" as const]))}
          rowTones={Object.fromEntries(dupes.map((r) => [r, "violation" as const]))}
        />
      )}
    </div>
  );
}

/** 1.4 — prime vs non-prime attributes. */
export function PrimeAttributes({ dataset }: { dataset: DatasetName }) {
  const rel = getDataset(dataset);
  const keys = candidateKeys(rel).result;
  const prime = primeAttributes(rel, keys);
  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <p className="text-sm">
        Candidate key{keys.length > 1 ? "s" : ""}:{" "}
        {keys.map((k) => (
          <code key={k.join()} className="mr-2 font-mono">
            {fmtSet(k)}
          </code>
        ))}
      </p>
      <div>
        <p className="mb-1 text-sm font-semibold">Prime (part of some candidate key)</p>
        <AttrChips
          attrs={prime}
          tones={Object.fromEntries(prime.map((a) => [a, "key" as const]))}
          label="Prime attributes"
        />
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Non-prime</p>
        <AttrChips
          attrs={rel.attrs.filter((a) => !prime.includes(a))}
          label="Non-prime attributes"
        />
      </div>
    </div>
  );
}

/** 1.5 — foreign keys between Orders and Customers, and what referential integrity blocks. */
export function ForeignKeyDemo() {
  const customers0 = useMemo(
    () => projectRows(orders1NF.rows!, ["CustomerID", "CustomerName", "CustomerCity"]),
    [],
  );
  const orders0 = useMemo(
    () => projectRows(orders1NF.rows!, ["OrderID", "OrderDate", "CustomerID"]),
    [],
  );
  const [orders, setOrders] = useState<Row[]>(orders0);
  const [customers, setCustomers] = useState<Row[]>(customers0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const addOrphan = () => {
    const candidate = { OrderID: "O108", OrderDate: "2026-01-22", CustomerID: "C9" };
    const orphans = findOrphans([candidate], ["CustomerID"], customers, ["CustomerID"]);
    if (orphans.length)
      setMsg({
        ok: false,
        text: "Rejected: there is no customer C9. An order must point at a customer that exists — that's referential integrity.",
      });
    else {
      setOrders([...orders, candidate]);
      setMsg({ ok: true, text: "Added." });
    }
  };
  const addValid = () => {
    const candidate = { OrderID: "O108", OrderDate: "2026-01-22", CustomerID: "C3" };
    if (orders.some((o) => o.OrderID === "O108"))
      return setMsg({ ok: false, text: "O108 already exists — a primary key can't repeat." });
    setOrders([...orders, candidate]);
    setMsg({
      ok: true,
      text: "Added O108 for C3 (Meera Iyer). C3 exists in Customers, so the foreign key is valid.",
    });
  };
  const deleteCustomer = (id: string) => {
    const row = customers.find((c) => c.CustomerID === id)!;
    const refs = referencingRows(orders, ["CustomerID"], row, ["CustomerID"]);
    if (refs.length) {
      setMsg({
        ok: false,
        text: `Blocked: ${refs.length} order${refs.length === 1 ? "" : "s"} (${refs.map((i) => orders[i].OrderID).join(", ")}) still point at ${id}. Deleting the customer would leave them pointing at nothing.`,
      });
    } else {
      setCustomers(customers.filter((c) => c.CustomerID !== id));
      setMsg({ ok: true, text: `Deleted ${id}; no order referred to it.` });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={addOrphan}>Add order O108 for customer C9</Button>
        <Button onClick={addValid}>Add order O108 for customer C3</Button>
        <Button onClick={() => deleteCustomer("C1")}>Delete customer C1</Button>
        <Button
          variant="ghost"
          onClick={() => {
            setOrders(orders0);
            setCustomers(customers0);
            setMsg(null);
          }}
        >
          Reset
        </Button>
      </div>
      {msg && (
        <Callout
          tone={msg.ok ? "fixed" : "violation"}
          title={msg.ok ? "Allowed" : "Referential integrity"}
          live
        >
          {msg.text}
        </Callout>
      )}
      <div className="grid gap-3 xl:grid-cols-2">
        <AnimatedTable
          caption="Orders"
          attrs={["OrderID", "OrderDate", "CustomerID"]}
          rows={orders}
          pk={["OrderID"]}
          fks={["CustomerID"]}
          rowKey={(r) => String(r.OrderID)}
        />
        <AnimatedTable
          caption="Customers"
          attrs={["CustomerID", "CustomerName", "CustomerCity"]}
          rows={customers}
          pk={["CustomerID"]}
          rowKey={(r) => String(r.CustomerID)}
        />
      </div>
    </div>
  );
}

export function DatasetKeyFinder({ dataset }: { dataset: DatasetName }) {
  return <KeyFinder relation={getDataset(dataset)} />;
}
