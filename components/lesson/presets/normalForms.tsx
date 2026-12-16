"use client";

/**
 * Lesson visuals for Modules 5–8 (1NF → BCNF). Each takes a dataset name so MDX carries
 * no data or answers; everything shown is computed by the engine.
 */
import { useMemo, useState } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { AnimatedTable } from "@/components/viz/AnimatedTable";
import { AnomalySimulator } from "@/components/viz/AnomalySimulator";
import { FixPlayer, NFReport } from "@/components/viz/NFDetector";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { ToneBadge } from "@/components/ui/ToneBadge";
import { getDataset, type DatasetName } from "@/datasets/registry";
import { presetById } from "@/datasets/detectorPresets";
import { accountManagers } from "@/datasets/store/accountManagers";
import { customerPhones, expandAddress } from "@/datasets/store/customerPhones";
import { detectAnomalies } from "@/engine/anomalies";
import {
  decompose2NF,
  decomposeBCNF,
  synthesize3NF,
  type SchemaRelation,
} from "@/engine/decompose";
import { checkFDOnRows } from "@/engine/detect";
import { naturalJoin } from "@/engine/integrity";
import { checkNF } from "@/engine/normalForms";
import { to1NF } from "@/engine/oneNF";
import type { Relation, Row } from "@/engine/types";
import { fmtFD, fmtSchema } from "@/engine/util";

type Target = "1NF" | "2NF" | "3NF" | "BCNF";
type SplitTarget = "2NF" | "3NF" | "BCNF";

const settingsFor = (dataset: DatasetName) => presetById.get(dataset);

/** The tables a decomposition of a dataset produces (engine output). */
export function decomposedTables(dataset: DatasetName, target: SplitTarget): SchemaRelation[] {
  const rel = getDataset(dataset);
  const naming = settingsFor(dataset)?.naming ?? {};
  const f = target === "2NF" ? decompose2NF : target === "3NF" ? synthesize3NF : decomposeBCNF;
  return f(rel, naming).result.relations;
}

/**
 * The NF detector's report on a dataset — or on one table of its decomposition
 * (`after` + `table`), e.g. the Orders table left after the 2NF split.
 */
export function NFCheck({
  dataset,
  after,
  table,
  fixLevels,
  fix,
}: {
  dataset: DatasetName;
  after?: SplitTarget;
  table?: string;
  fixLevels?: Target[];
  fix?: Target;
}) {
  const rel = useMemo((): Relation => {
    if (!after) return getDataset(dataset);
    const t = decomposedTables(dataset, after).find((r) => r.name === table);
    if (!t) throw new Error(`No table ${table} after ${after}`);
    return t;
  }, [dataset, after, table]);
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
      <p className="mb-3 font-mono text-sm font-semibold">{fmtSchema(rel.name, rel.attrs)}</p>
      <NFReport
        relation={rel}
        settings={after ? undefined : settingsFor(dataset)}
        fixLevels={fixLevels}
        initialFix={fix ?? null}
      />
    </div>
  );
}

/** Plays the fix of a dataset to one normal form. */
export function NormalizePlayer({ dataset, target }: { dataset: DatasetName; target: Target }) {
  return (
    <FixPlayer relation={getDataset(dataset)} settings={settingsFor(dataset)} target={target} />
  );
}

/** 5.2 — two ways to give every value its own cell: one long table, or separate tables. */
export function OneNFCompare() {
  const [mode, setMode] = useState<"flatten" | "separate">("separate");
  const results = useMemo(
    () => ({
      flatten: to1NF(customerPhones, { mode: "flatten", expand: { Addresses: expandAddress } })
        .result,
      separate: to1NF(customerPhones, { mode: "separate", expand: { Addresses: expandAddress } })
        .result,
    }),
    [],
  );
  const r = results[mode];
  // Priya (C1) has two phones and two addresses: count what each fix needs for her.
  const who = "C1";
  const name = String(customerPhones.rows!.find((x) => x.CustomerID === who)?.CustomerName);
  const flatFor = results.flatten.relations[0].rows.filter((x) => x.CustomerID === who).length;
  const countIn = (attr: string) =>
    results.separate.relations
      .find((t) => t.attrs.includes(attr))!
      .rows.filter((x) => x.CustomerID === who).length;
  const phones = countIn("Phone");
  const addresses = countIn("AddressID");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a 1NF fix">
        {(["separate", "flatten"] as const).map((m) => (
          <Button
            key={m}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className="aria-pressed:border-accent aria-pressed:bg-accent/10"
          >
            {m === "separate" ? "Separate tables" : "One long table"}
          </Button>
        ))}
      </div>
      {mode === "flatten" ? (
        <Callout tone="violation" title={`${name} needs ${flatFor} rows`}>
          She has {phones} phones and {addresses} addresses, and the two lists have nothing to do
          with each other, so every phone is paired with every address: {phones} × {addresses} ={" "}
          {flatFor} rows. Each phone and each address is written more than once. This is 1NF, but
          full of repeated facts.
        </Callout>
      ) : (
        <Callout tone="fixed" title={`${name}: ${phones} phone rows, ${addresses} address rows`}>
          Each list gets its own table, linked by the customer&apos;s key. Nothing is copied, and a
          new phone is one new row.
        </Callout>
      )}
      <div className="grid gap-4">
        {r.relations.map((t) => (
          <AnimatedTable
            key={`${mode}-${t.name}`}
            caption={`${t.name} (${t.rows.length} rows)`}
            label={`${t.name}, ${mode === "flatten" ? "one long table" : "separate tables"}`}
            attrs={t.attrs}
            rows={t.rows}
            pk={t.pk}
            fks={t.fks.flatMap((f) => f.attrs)}
          />
        ))}
      </div>
    </div>
  );
}

/** Which normal form each table of a decomposition reaches. */
export function SchemaNF({ dataset, target }: { dataset: DatasetName; target: SplitTarget }) {
  const tables = useMemo(
    () => decomposedTables(dataset, target).map((t) => ({ t, nf: checkNF(t).result })),
    [dataset, target],
  );
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {tables.map(({ t, nf }) => (
        <li key={t.name} className="rounded-lg border border-border bg-surface p-3 text-sm">
          <p className="font-mono font-semibold break-words">{fmtSchema(t.name, t.attrs)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <ToneBadge
              tone={nf.highest === "BCNF" ? "fixed" : "violation"}
              label={`Highest: ${nf.highest}`}
            />
            <span className="text-muted">
              Key {nf.keys.map((k) => `{${k.join(", ")}}`).join(", ")}
            </span>
          </div>
          {nf.violations.map((v, i) => (
            <p key={i} className="mt-2 text-muted">
              {v.fd ? <code className="font-mono">{fmtFD(v.fd)}</code> : null} breaks {v.nf}.
            </p>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** Re-run the anomaly simulator on each table of a decomposition. */
export function SchemaAnomalies({
  dataset,
  target,
}: {
  dataset: DatasetName;
  target: SplitTarget;
}) {
  const tables = useMemo(
    () =>
      decomposedTables(dataset, target).map((t) => ({
        t,
        report: detectAnomalies(t).result,
      })),
    [dataset, target],
  );
  const [pick, setPick] = useState(
    () =>
      // Start on a table that still has a problem, if any.
      (tables.find((x) => x.report.totalRedundantCells > 0) ?? tables[0]).t.name,
  );
  const current = tables.find((x) => x.t.name === pick) ?? tables[0];
  return (
    <div className="space-y-3">
      <ul className="grid gap-2 sm:grid-cols-2">
        {tables.map(({ t, report }) => {
          const clean = report.totalRedundantCells === 0;
          return (
            <li key={t.name}>
              <button
                type="button"
                aria-pressed={pick === t.name}
                onClick={() => setPick(t.name)}
                className="flex w-full items-center gap-2 rounded-lg border border-border bg-surface p-3 text-left text-sm hover:bg-surface-2 aria-pressed:border-accent aria-pressed:bg-accent/10"
              >
                {clean ? (
                  <CircleCheck className="h-5 w-5 shrink-0 text-fixed-text" aria-hidden />
                ) : (
                  <TriangleAlert className="h-5 w-5 shrink-0 text-violation-text" aria-hidden />
                )}
                <span>
                  <span className="font-mono font-semibold">{t.name}</span>
                  <span className="block text-muted">
                    {clean
                      ? "No repeated facts"
                      : `${report.totalRedundantCells} repeated cell${report.totalRedundantCells === 1 ? "" : "s"}`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <AnomalySimulator key={current.t.name} relation={current.t} />
    </div>
  );
}

/**
 * 8.3 — the BCNF tables can't stop a customer getting two managers for one category:
 * each table accepts the new row, but the joined data breaks the lost rule.
 */
export function LostRuleDemo() {
  const tables = useMemo(
    () =>
      decomposeBCNF(accountManagers, {
        names: { AccountManager: "ManagerCategory" },
        remainderName: "CustomerManager",
      }).result.relations,
    [],
  );
  const lost = accountManagers.fds[0]; // CustomerID, Category → AccountManager
  const managers = tables.find((t) => t.name === "ManagerCategory")!;
  const links = tables.find((t) => t.name === "CustomerManager")!;
  const extra: Row = { CustomerID: "B1", AccountManager: "Anitha" };
  const [added, setAdded] = useState(false);
  const linkRows = added ? [...links.rows!, extra] : links.rows!;
  const joined = naturalJoin(linkRows, managers.rows!);
  const check = checkFDOnRows(lost, joined);
  const anithaCat = managers.rows!.find((r) => r.AccountManager === "Anitha")?.Category;
  const clash = new Set(check.counterExample ?? []);
  const pair = (check.counterExample ?? []).map((i) => joined[i]);
  return (
    <div className="space-y-3">
      <div className="grid gap-4 md:grid-cols-2">
        <AnimatedTable
          caption={managers.name}
          attrs={managers.attrs}
          rows={managers.rows!}
          pk={managers.pk}
        />
        <AnimatedTable
          caption={links.name}
          attrs={links.attrs}
          rows={linkRows}
          pk={links.pk}
          fks={["AccountManager"]}
          rowTones={added ? { [linkRows.length - 1]: "info" } : {}}
        />
      </div>
      <Button onClick={() => setAdded((a) => !a)}>
        {added ? "Undo" : "Add: customer B1 also gets Anitha"}
      </Button>
      {added && (
        <>
          <Callout tone="info" title="Both tables accept the row">
            ({String(extra.CustomerID)}, {String(extra.AccountManager)}) is a new key in{" "}
            {links.name}, and Anitha already exists in {managers.name}. No key is broken.
          </Callout>
          <AnimatedTable
            caption="Joined back together"
            label="CustomerManager joined with ManagerCategory"
            attrs={["CustomerID", "Category", "AccountManager"]}
            rows={joined}
            rowTones={Object.fromEntries([...clash].map((i) => [i, "violation" as const]))}
          />
          <Callout tone={check.consistent ? "fixed" : "violation"} title="The lost rule is broken">
            B1 now has two {String(anithaCat)} managers
            {pair.length === 2 &&
              ` (rows ${check.counterExample![0] + 1} and ${check.counterExample![1] + 1}: ${String(pair[0].AccountManager)} and ${String(pair[1].AccountManager)})`}
            , but the business rule says one per category. Neither table holds CustomerID, Category
            and AccountManager together, so no key can stop this — the application (or a trigger)
            has to.
          </Callout>
        </>
      )}
    </div>
  );
}
