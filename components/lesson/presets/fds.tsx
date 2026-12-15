"use client";

import { useMemo, useState } from "react";
import { FDGraph, kindLabel, kindTone } from "@/components/viz/FDGraph";
import { FDArrowBuilder } from "@/components/viz/FDArrowBuilder";
import { DependencyDetective } from "@/components/viz/DependencyDetective";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { ToneBadge } from "@/components/ui/ToneBadge";
import { getDataset, type DatasetName } from "@/datasets/registry";
import { checkFDOnRows } from "@/engine/detect";
import { implies } from "@/engine/closure";
import { classifyFD, isFullDependency, type FDKind } from "@/engine/normalForms";
import { parseFDs } from "@/engine/parse";
import type { FD } from "@/engine/types";
import { fdId, fmtFD, validateRelation } from "@/engine/util";

/** Dependency diagram for a dataset, optionally emphasising one kind of FD. */
export function DatasetFDGraph({
  dataset,
  emphasise,
}: {
  dataset: DatasetName;
  emphasise?: FDKind;
}) {
  const rel = getDataset(dataset);
  const hot = useMemo(
    () =>
      emphasise ? rel.fds.filter((fd) => classifyFD(fd, rel).kind === emphasise).map(fdId) : [],
    [rel, emphasise],
  );
  return <FDGraph relation={rel} highlightFDs={hot} />;
}

/** Type any FD; see whether it's trivial, full, partial or transitive — and whether the data agrees. */
export function FDClassifierTool({
  dataset,
  initial = "",
}: {
  dataset: DatasetName;
  initial?: string;
}) {
  const rel = getDataset(dataset);
  const [text, setText] = useState(initial);
  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    const r = parseFDs(text);
    if (!r.ok) return { error: r.error.message };
    if (r.fds.length !== 1)
      return { error: "Type exactly one dependency, like OrderID -> OrderDate." };
    try {
      validateRelation({ ...rel, fds: r.fds });
    } catch (e) {
      return { error: (e as Error).message };
    }
    const fd = r.fds[0];
    return {
      fd,
      holds: implies(rel.fds, fd),
      cls: classifyFD(fd, rel),
      full: isFullDependency(fd, rel.fds),
      data: rel.rows ? checkFDOnRows(fd, rel.rows) : null,
    };
  }, [text, rel]);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <label className="block text-sm font-semibold" htmlFor={`cls-${dataset}`}>
        Type a dependency on <code className="font-mono">{rel.name}</code>
      </label>
      <input
        id={`cls-${dataset}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="e.g. OrderID, ProductID -> ProductName"
        spellCheck={false}
        className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 font-mono text-sm"
      />
      <p className="text-xs text-muted">Columns: {rel.attrs.join(", ")}</p>
      <div aria-live="polite" className="space-y-2">
        {parsed && "error" in parsed && (
          <Callout tone="violation" title="Can't read that yet">
            {parsed.error}
          </Callout>
        )}
        {parsed && "fd" in parsed && parsed.fd && (
          <>
            <Callout
              tone={parsed.holds ? "fixed" : "violation"}
              title={
                parsed.holds
                  ? "Holds under the store's rules"
                  : "Does not follow from the store's rules"
              }
            >
              {parsed.holds
                ? `Given the business rules, knowing ${parsed.fd.lhs.join(", ")} always tells you ${parsed.fd.rhs.join(", ")}.`
                : `The rules don't guarantee it, so it isn't a dependency of ${rel.name}. ${parsed.data && !parsed.data.consistent ? parsed.data.reason : ""}`}
            </Callout>
            {parsed.holds && (
              <div className="rounded-lg border border-border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="font-mono font-semibold">{fmtFD(parsed.fd)}</code>
                  <ToneBadge tone={kindTone[parsed.cls.kind]} label={kindLabel[parsed.cls.kind]} />
                  {parsed.cls.kind !== "trivial" && (
                    <ToneBadge
                      tone={parsed.full.full ? "fixed" : "partial"}
                      label={parsed.full.full ? "Full" : "Not full"}
                    />
                  )}
                </div>
                <p className="mt-2">{parsed.cls.reason}</p>
                {parsed.cls.kind !== "trivial" && (
                  <p className="mt-1 text-muted">{parsed.full.reason}</p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function DatasetDetective({
  dataset,
  suggestions = "",
}: {
  dataset: DatasetName;
  suggestions?: string;
}) {
  const rel = getDataset(dataset);
  const s = parseFDs(suggestions);
  return (
    <DependencyDetective
      name={rel.name}
      attrs={rel.attrs}
      rows={rel.rows ?? []}
      suggestions={s.ok ? s.fds : []}
    />
  );
}

/** 2.7 — draw the store's dependencies yourself, then check them against the real rules. */
export function BuildFDsChallenge({ dataset }: { dataset: DatasetName }) {
  const rel = getDataset(dataset);
  const [mine, setMine] = useState<FD[]>([]);
  const [checked, setChecked] = useState(false);
  const missing = rel.fds.filter((fd) => !implies(mine, fd));
  const wrong = mine.filter((fd) => !implies(rel.fds, fd));
  return (
    <div className="space-y-3">
      <FDArrowBuilder
        name={rel.name}
        attrs={rel.attrs}
        onChange={(f) => {
          setMine(f);
          setChecked(false);
        }}
      />
      <Button variant="primary" onClick={() => setChecked(true)}>
        Check against the store&apos;s rules
      </Button>
      {checked && (
        <div aria-live="polite" className="space-y-2">
          {missing.length === 0 && wrong.length === 0 ? (
            <Callout tone="fixed" title="Matches the business rules">
              Your {mine.length} dependenc{mine.length === 1 ? "y says" : "ies say"} exactly what
              the store&apos;s rules say (the two sets are equivalent).
            </Callout>
          ) : (
            <>
              {wrong.map((fd) => (
                <Callout key={fmtFD(fd)} tone="violation" title={`Not a rule: ${fmtFD(fd)}`}>
                  The store&apos;s rules don&apos;t imply this.{" "}
                  {rel.rows && !checkFDOnRows(fd, rel.rows).consistent
                    ? checkFDOnRows(fd, rel.rows).reason
                    : "Ask: could two rows share the left side but differ on the right?"}
                </Callout>
              ))}
              {missing.length > 0 && (
                <Callout
                  tone="partial"
                  title={`${missing.length} rule${missing.length === 1 ? "" : "s"} still missing`}
                >
                  Your arrows don&apos;t yet capture everything. Hint: what does{" "}
                  <code className="font-mono">{missing[0].lhs.join(", ")}</code> tell you?
                </Callout>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
