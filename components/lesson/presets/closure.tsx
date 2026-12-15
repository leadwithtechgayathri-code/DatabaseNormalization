"use client";

import { useMemo, useState } from "react";
import { ClosureStepper } from "@/components/viz/ClosureStepper";
import { StepPlayer } from "@/components/viz/StepPlayer";
import { Callout } from "@/components/ui/Callout";
import { Tabs } from "@/components/ui/Tabs";
import { getDataset, type DatasetName } from "@/datasets/registry";
import { closureSet, equivalent, implies } from "@/engine/closure";
import { isSuperkey } from "@/engine/keys";
import { combineByLhs, minimalCover } from "@/engine/minimalCover";
import { parseAttrs, parseFDs } from "@/engine/parse";
import { armstrongProof, type ProofLine, type Rule } from "@/engine/proof";
import type { FD } from "@/engine/types";
import { fmtFD, fmtSet, inOrder } from "@/engine/util";

export function DatasetClosure({ dataset, start }: { dataset: DatasetName; start: string }) {
  const rel = getDataset(dataset);
  return <ClosureStepper attrs={rel.attrs} fds={rel.fds} initial={parseAttrs(start)} />;
}

const ruleName: Record<Rule, string> = {
  given: "Given",
  reflexivity: "Reflexivity",
  augmentation: "Augmentation",
  transitivity: "Transitivity",
  union: "Union",
  decomposition: "Decomposition",
};

/** Step-by-step Armstrong proof of a target FD (3.1 / 3.2). */
export function ProofPlayer({ dataset, target }: { dataset: DatasetName; target: string }) {
  const rel = getDataset(dataset);
  const [text, setText] = useState(target);
  const parsed = parseFDs(text);
  const fd = parsed.ok && parsed.fds.length === 1 ? parsed.fds[0] : null;
  const trace = useMemo(() => (fd ? armstrongProof(rel.fds, fd) : null), [fd, rel.fds]);
  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold" htmlFor={`proof-${dataset}`}>
        Prove
      </label>
      <input
        id={`proof-${dataset}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 font-mono text-sm"
      />
      {!fd && (
        <p className="text-sm text-muted">Type one dependency, like OrderID -&gt; CustomerCity.</p>
      )}
      {trace && (
        <StepPlayer
          key={text}
          label={`Proof of ${text}`}
          steps={trace.steps}
          render={(step) => {
            const lines = ((step.snapshot as { lines?: ProofLine[] } | undefined)?.lines ??
              []) as ProofLine[];
            if (!trace.result) return <p className="text-muted">No proof exists.</p>;
            return (
              <ol className="space-y-1">
                {lines.map((l, i) => (
                  <li
                    key={i}
                    className={`flex flex-wrap items-baseline gap-2 rounded px-2 py-1 font-mono text-sm ${i === lines.length - 1 ? "bg-accent/10 font-bold" : ""}`}
                  >
                    <span className="w-6 text-muted">{i + 1}.</span>
                    <span>{fmtFD(l.fd)}</span>
                    <span className="font-sans text-xs text-muted">
                      {ruleName[l.rule]}
                      {l.from.length ? ` (from ${l.from.map((j) => j + 1).join(", ")})` : ""}
                    </span>
                  </li>
                ))}
              </ol>
            );
          }}
        />
      )}
    </div>
  );
}

/** 3.4 — three uses of closure: superkey test, implication test, equivalence test. */
export function ClosureToolkit({ dataset }: { dataset: DatasetName }) {
  const rel = getDataset(dataset);
  const [tab, setTab] = useState("superkey");
  const [x, setX] = useState("OrderID, ProductID");
  const [fdText, setFdText] = useState("OrderID -> CustomerCity");
  const [gText, setGText] = useState(rel.fds.map((f) => fmtFD(f).replaceAll("→", "->")).join("\n"));

  const superkey = useMemo(() => {
    const attrs = parseAttrs(x).filter((a) => rel.attrs.includes(a));
    if (!attrs.length) return null;
    return {
      attrs,
      cl: inOrder(closureSet(attrs, rel.fds), rel.attrs),
      ok: isSuperkey(attrs, rel),
    };
  }, [x, rel]);
  const imp = useMemo(() => {
    const p = parseFDs(fdText);
    if (!p.ok || p.fds.length !== 1) return null;
    const fd = p.fds[0];
    return { fd, cl: inOrder(closureSet(fd.lhs, rel.fds), rel.attrs), ok: implies(rel.fds, fd) };
  }, [fdText, rel]);
  const eq = useMemo(() => {
    const p = parseFDs(gText);
    if (!p.ok) return { error: p.error.message };
    const G: FD[] = p.fds;
    return {
      ok: equivalent(rel.fds, G),
      missingFromG: rel.fds.filter((f) => !implies(G, f)),
      extraInG: G.filter((g) => !implies(rel.fds, g)),
    };
  }, [gText, rel]);

  const input =
    "h-11 w-full rounded-md border border-border-strong bg-surface px-3 font-mono text-sm";
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
      <Tabs
        label="Closure toolkit"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "superkey", label: "Is X a superkey?" },
          { id: "implies", label: "Does F imply X → Y?" },
          { id: "equiv", label: "Are F and G equivalent?" },
        ]}
      >
        {tab === "superkey" && (
          <div className="space-y-3">
            <label className="text-sm font-semibold" htmlFor="tk-x">
              X =
            </label>
            <input id="tk-x" className={input} value={x} onChange={(e) => setX(e.target.value)} />
            {superkey && (
              <Callout
                tone={superkey.ok ? "fixed" : "violation"}
                title={superkey.ok ? "Yes — a superkey" : "No — not a superkey"}
                live
              >
                {fmtSet(superkey.attrs)}⁺ = {fmtSet(superkey.cl)}.{" "}
                {superkey.ok
                  ? "That is every attribute."
                  : `Missing: ${rel.attrs.filter((a) => !superkey.cl.includes(a)).join(", ")}.`}
              </Callout>
            )}
          </div>
        )}
        {tab === "implies" && (
          <div className="space-y-3">
            <label className="text-sm font-semibold" htmlFor="tk-fd">
              Dependency
            </label>
            <input
              id="tk-fd"
              className={input}
              value={fdText}
              onChange={(e) => setFdText(e.target.value)}
            />
            {imp && (
              <Callout
                tone={imp.ok ? "fixed" : "violation"}
                title={imp.ok ? "Yes — F implies it" : "No — F does not imply it"}
                live
              >
                Compute {fmtSet(imp.fd.lhs)}⁺ = {fmtSet(imp.cl)}.{" "}
                {imp.ok
                  ? `It contains ${imp.fd.rhs.join(", ")}.`
                  : `It does not contain ${imp.fd.rhs.filter((a) => !imp.cl.includes(a)).join(", ")}.`}
              </Callout>
            )}
          </div>
        )}
        {tab === "equiv" && (
          <div className="space-y-3">
            <p className="text-sm">
              F is the store&apos;s rules for <code className="font-mono">{rel.name}</code>. Edit G
              below.
            </p>
            <textarea
              className={`${input} h-36 py-2`}
              value={gText}
              onChange={(e) => setGText(e.target.value)}
              aria-label="FD set G"
              spellCheck={false}
            />
            {"error" in eq ? (
              <Callout tone="violation" title="Can't read G">
                {eq.error}
              </Callout>
            ) : (
              <Callout
                tone={eq.ok ? "fixed" : "violation"}
                title={eq.ok ? "Equivalent" : "Not equivalent"}
                live
              >
                {eq.ok
                  ? "Every FD of F follows from G, and every FD of G follows from F."
                  : [
                      eq.missingFromG.length
                        ? `G can't derive: ${eq.missingFromG.map(fmtFD).join("; ")}.`
                        : "",
                      eq.extraInG.length
                        ? ` F can't derive: ${eq.extraInG.map(fmtFD).join("; ")}.`
                        : "",
                    ].join("")}
              </Callout>
            )}
          </div>
        )}
      </Tabs>
    </div>
  );
}

/** 3.5 — minimal cover, step by step, on editable FDs. */
export function MinimalCoverPlayer({ fds: initial }: { fds: string }) {
  const [text, setText] = useState(initial);
  const p = parseFDs(text);
  const trace = useMemo(() => (p.ok ? minimalCover(p.fds) : null), [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-3">
      <label htmlFor="mc-in" className="text-sm font-semibold">
        Dependencies (one per line)
      </label>
      <textarea
        id="mc-in"
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="h-32 w-full rounded-md border border-border-strong bg-surface p-2 font-mono text-sm"
      />
      {!p.ok && (
        <Callout tone="violation" title="Can't read that yet">
          {p.error.message}
        </Callout>
      )}
      {trace && (
        <StepPlayer
          key={text}
          label="Minimal cover"
          steps={trace.steps}
          render={(step, i) => {
            // Show the FD set as it stands after this step (latest snapshot at or before it).
            const snap = [...trace.steps.slice(0, i + 1)]
              .reverse()
              .find((s) => (s.snapshot as { fds?: FD[] } | undefined)?.fds);
            const fds = ((snap?.snapshot as { fds: FD[] } | undefined)?.fds ?? []) as FD[];
            const removed = step.highlight?.tone === "violation";
            return (
              <div>
                <p className="mb-2 text-sm font-semibold">
                  {i === trace.steps.length - 1 ? "Result (grouped)" : "Working set"}
                </p>
                <ul className="space-y-1">
                  {(i === trace.steps.length - 1 ? combineByLhs(fds) : fds).map((f) => (
                    <li
                      key={fmtFD(f)}
                      className="rounded border border-border px-2 py-1 font-mono text-sm"
                    >
                      {fmtFD(f)}
                    </li>
                  ))}
                </ul>
                {removed && (
                  <p className="mt-2 text-sm text-violation-text">
                    This step removes something — see the caption below.
                  </p>
                )}
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
