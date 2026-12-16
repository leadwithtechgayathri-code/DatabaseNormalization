"use client";

/**
 * Lesson visuals for Module 10 (multivalued and join dependencies). Data comes from the
 * store datasets; every verdict comes from the engine.
 */
import { useMemo, useState } from "react";
import { Plus, RotateCcw } from "lucide-react";
import { AnimatedTable } from "@/components/viz/AnimatedTable";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { getDataset, type DatasetName } from "@/datasets/registry";
import { checkMVDOnRows, joinProjections } from "@/engine/mvd";
import { projectRows } from "@/engine/integrity";
import type { Row, Tone } from "@/engine/types";
import { fmtMVD } from "@/engine/util";

const sameRow = (a: Row, b: Row, attrs: string[]) => attrs.every((x) => a[x] === b[x]);

/**
 * 10.1 — add a new colour for one product in one size, and let the engine say which rows
 * the multivalued dependency now requires.
 */
export function MVDAddColour({
  product = "P4",
  colour = "Maroon",
}: {
  product?: string;
  colour?: string;
}) {
  const rel = getDataset("productVariants");
  const base = useMemo(() => rel.rows!.filter((r) => r.ProductID === product), [rel, product]);
  const sizes = useMemo(() => [...new Set(base.map((r) => r.Size))], [base]);
  const [added, setAdded] = useState<Row[]>([]);
  const rows = [...base, ...added];
  const mvd = rel.mvds![0];
  const check = checkMVDOnRows(mvd, rows, rel.attrs);
  const missing = check.missingRow;
  const rowTones: Record<number, Tone> = {};
  added.forEach((_, i) => (rowTones[base.length + i] = check.consistent ? "fixed" : "info"));
  if (check.counterExample) for (const i of check.counterExample) rowTones[i] = "violation";

  return (
    <div className="space-y-3">
      <AnimatedTable
        caption={`ProductVariants for ${product} (${rows.length} rows)`}
        label={`Product variants for ${product}`}
        attrs={rel.attrs}
        rows={rows}
        rowTones={rowTones}
        rowKey={(r) => `${r.Color}|${r.Size}`}
      />
      <div className="flex flex-wrap gap-2">
        {added.length === 0 ? (
          <Button
            variant="primary"
            onClick={() => setAdded([{ ProductID: product, Color: colour, Size: sizes[0] }])}
          >
            <Plus className="h-4 w-4" aria-hidden /> Add {colour} in {sizes[0]}
          </Button>
        ) : (
          missing && (
            <Button variant="primary" onClick={() => setAdded([...added, missing])}>
              <Plus className="h-4 w-4" aria-hidden /> Add the missing row ({String(missing.Color)},{" "}
              {String(missing.Size)})
            </Button>
          )
        )}
        <Button variant="ghost" onClick={() => setAdded([])} disabled={added.length === 0}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Reset
        </Button>
      </div>
      <div aria-live="polite">
        {added.length === 0 ? (
          <p className="text-sm text-muted">
            Rule: <span className="font-mono">{fmtMVD(mvd)}</span>. Every colour of a product comes
            in every size.
          </p>
        ) : check.consistent ? (
          <Callout tone="fixed" title="Consistent again">
            {colour} now appears once per size: {added.length} new rows for one new colour. In
            general, one new colour costs one row per size.
          </Callout>
        ) : (
          <Callout tone="violation" title="A row is missing">
            {check.reason}
          </Callout>
        )}
      </div>
    </div>
  );
}

/**
 * 10.3 — join any two (or all three) projections of a table with a join dependency, and
 * highlight the invented rows.
 */
export function JoinPairs({ dataset }: { dataset: DatasetName }) {
  const rel = getDataset(dataset);
  const parts = rel.jds![0].parts;
  const label = (p: string[]) => p.join("");
  const choices = useMemo(
    () => [...parts.flatMap((a, i) => parts.slice(i + 1).map((b) => [a, b])), parts],
    [parts],
  );
  const [pick, setPick] = useState(choices.length - 1);
  const chosen = choices[pick];
  const result = useMemo(() => joinProjections(rel.rows!, chosen, rel.attrs), [rel, chosen]);
  const tones: Record<number, Tone> = {};
  result.rows.forEach((r, i) => {
    if (result.spurious.some((s) => sameRow(s, r, rel.attrs))) tones[i] = "violation";
  });
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {parts.map((p) => (
          <AnimatedTable
            key={label(p)}
            caption={label(p)}
            label={`Table ${label(p)}`}
            attrs={p}
            rows={projectRows(rel.rows!, p)}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Tables to join">
        {choices.map((c, i) => (
          <Button
            key={i}
            aria-pressed={pick === i}
            variant={pick === i ? "primary" : "secondary"}
            onClick={() => setPick(i)}
          >
            {c.length === parts.length ? "Join all three" : `${label(c[0])} ⋈ ${label(c[1])}`}
          </Button>
        ))}
      </div>
      <AnimatedTable
        caption={`Join result (${result.rows.length} rows; original has ${rel.rows!.length})`}
        label="Join result"
        attrs={rel.attrs}
        rows={result.rows}
        rowTones={tones}
      />
      <div aria-live="polite">
        {result.spurious.length === 0 ? (
          <Callout tone="fixed" title="Exactly the original rows">
            Every joined row is a real shipment.
          </Callout>
        ) : (
          <Callout
            tone="violation"
            title={`${result.spurious.length} invented row${result.spurious.length === 1 ? "" : "s"}`}
          >
            The highlighted row{result.spurious.length === 1 ? " is" : "s are"} not in {rel.name}:
            two tables alone can&apos;t tell which combinations really happen.
          </Callout>
        )}
      </div>
    </div>
  );
}
