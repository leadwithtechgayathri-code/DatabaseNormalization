"use client";

import { useId, useMemo, useState } from "react";
import { Wand2 } from "lucide-react";
import { checkNF, type NormalForm, type Violation } from "@/engine/normalForms";
import {
  decompose2NF,
  decomposeBCNF,
  synthesize3NF,
  type Decomposition,
  type NamingOptions,
} from "@/engine/decompose";
import { to1NF, type To1NFOptions, type To1NFSnapshot } from "@/engine/oneNF";
import { decompose4NF, decompose5NF, highestNormalForm } from "@/engine/mvd";
import { parseAttrs, parseFDs } from "@/engine/parse";
import type { FD, Relation, Tone, Traced } from "@/engine/types";
import { fmtFD, fmtJD, fmtList, fmtMVD, fmtSet } from "@/engine/util";
import { detectorPresets, presetById, type DetectorPreset } from "@/datasets/detectorPresets";
import { NFLadder, type LadderLevel, type LevelStatus } from "@/components/lesson/NFLadder";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { ToneBadge } from "@/components/ui/ToneBadge";
import { DecompositionView } from "./DecompositionView";
import { StepPlayer } from "./StepPlayer";
import { AnimatedTable } from "./AnimatedTable";

const CHECKED: Exclude<NormalForm, "UNF">[] = ["1NF", "2NF", "3NF", "BCNF"];
const rank = (nf: NormalForm) => ["UNF", ...CHECKED].indexOf(nf);

const violationTone: Record<Violation["kind"], Tone> = {
  "non-atomic": "violation",
  "repeating-group": "violation",
  partial: "partial",
  transitive: "transitive",
  "non-key-determinant": "violation",
};
const violationLabel: Record<Violation["kind"], string> = {
  "non-atomic": "List in a cell",
  "repeating-group": "Repeating group",
  partial: "Partial",
  transitive: "Transitive",
  "non-key-determinant": "Not a key",
};

export type FixTarget = Exclude<NormalForm, "UNF"> | "4NF" | "5NF";
type Target = FixTarget;

export interface NFDetectorProps {
  /** Preset ids to offer (default: all). */
  presetIds?: string[];
  /** Preset to start with, or "custom". */
  initial?: string;
  /** Offer "Your own table" (default true). */
  allowCustom?: boolean;
}

/**
 * NF detector (CLAUDE.md §7.6): pick a table or type one, see its keys, the highest normal
 * form it reaches, every violation with its FD and reason, and play the fix step by step.
 * All results come from the engine (checkNF, to1NF, decompose2NF, synthesize3NF, decomposeBCNF).
 */
export function NFDetector({ presetIds, initial, allowCustom = true }: NFDetectorProps) {
  const id = useId();
  const presets = presetIds
    ? presetIds.map((p) => presetById.get(p)).filter((p): p is DetectorPreset => !!p)
    : detectorPresets;
  const [choice, setChoice] = useState(initial ?? presets[0]?.id ?? "custom");
  const [attrsText, setAttrsText] = useState("A, B, C, D");
  const [fdsText, setFdsText] = useState("A, B -> C\nC -> D");
  /** A table produced by a 1NF fix, loaded back into the detector. */
  const [derived, setDerived] = useState<{ relation: Relation; from: DetectorPreset } | null>(null);

  const preset = choice === "custom" ? null : (presetById.get(choice) ?? null);

  const input = useMemo(():
    { relation: Relation; preset: DetectorPreset | null } | { error: string } => {
    if (derived)
      return { relation: derived.relation, preset: { ...derived.from, to1NF: undefined } };
    if (preset) return { relation: preset.relation, preset };
    const attrs = parseAttrs(attrsText);
    if (!attrs.length) return { error: "List the table's columns, separated by commas." };
    let fds: FD[] = [];
    if (fdsText.trim()) {
      const r = parseFDs(fdsText);
      if (!r.ok) return { error: r.error.message };
      fds = r.fds;
    }
    return { relation: { name: "R", attrs, fds }, preset: null };
  }, [derived, preset, attrsText, fdsText]);

  const select = (v: string) => {
    setChoice(v);
    setDerived(null);
  };

  const rel = "error" in input ? null : input.relation;
  const relKey = rel ? `${rel.name}|${fmtList(rel.attrs)}|${rel.fds.map(fmtFD).join(";")}` : "";

  return (
    <div className="space-y-5 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="grid gap-4 md:grid-cols-[minmax(0,18rem)_1fr]">
        <div className="space-y-3">
          <label htmlFor={`${id}-pick`} className="block text-sm font-semibold">
            Table to check
          </label>
          <select
            id={`${id}-pick`}
            value={choice}
            onChange={(e) => select(e.target.value)}
            className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-sm"
          >
            {(["store", "elsewhere"] as const).map((g) => {
              const items = presets.filter((p) => p.group === g);
              return items.length ? (
                <optgroup key={g} label={g === "store" ? "QuantixKart" : "Try it elsewhere"}>
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
            {allowCustom && <option value="custom">Your own table…</option>}
          </select>

          {choice === "custom" && !derived && (
            <>
              <label htmlFor={`${id}-attrs`} className="block text-sm font-semibold">
                Columns
              </label>
              <input
                id={`${id}-attrs`}
                value={attrsText}
                onChange={(e) => setAttrsText(e.target.value)}
                spellCheck={false}
                className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 font-mono text-sm"
              />
              <label htmlFor={`${id}-fds`} className="block text-sm font-semibold">
                Dependencies <span className="font-normal text-muted">(one per line)</span>
              </label>
              <textarea
                id={`${id}-fds`}
                value={fdsText}
                onChange={(e) => setFdsText(e.target.value)}
                rows={4}
                spellCheck={false}
                className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 font-mono text-sm"
              />
            </>
          )}

          {rel && (choice !== "custom" || derived) && (
            <div className="rounded-lg border border-border p-3 text-sm">
              <p className="font-mono font-semibold">
                {rel.name}({fmtList(rel.attrs)})
              </p>
              <ul className="mt-2 space-y-0.5 font-mono text-xs text-muted">
                {rel.fds.map((f) => (
                  <li key={fmtFD(f)}>{fmtFD(f)}</li>
                ))}
              </ul>
              {derived && (
                <Button variant="ghost" className="mt-2 -ml-2" onClick={() => select(choice)}>
                  Back to the original table
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0">
          {"error" in input ? (
            <div aria-live="polite">
              <Callout tone="violation" title="Can't read that yet">
                {input.error}
              </Callout>
            </div>
          ) : (
            <NFReport
              key={relKey}
              relation={input.relation}
              settings={input.preset ?? undefined}
              onUse1NF={(r) => preset && setDerived({ relation: r, from: preset })}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export interface FixSettings {
  to1NF?: To1NFOptions;
  naming?: NamingOptions & { keyName?: string };
}

/**
 * The detector's output for one table: NF ladder, keys, every violation, and
 * "Fix it step by step". Used by NFDetector, lessons and the Playground.
 */
export function NFReport({
  relation: rel,
  settings,
  onUse1NF,
  initialFix = null,
  fixLevels,
}: {
  relation: Relation;
  settings?: FixSettings;
  /** Offer "Check the new 1NF table" after a 1NF fix. */
  onUse1NF?: (r: Relation) => void;
  initialFix?: Target | null;
  /** Fix buttons to offer (default: every level not reached). */
  fixLevels?: Target[];
}) {
  const [fix, setFix] = useState<Target | null>(initialFix);
  const report = useMemo(() => {
    try {
      const declared = Boolean(rel.mvds?.length || rel.jds?.length);
      return { ok: checkNF(rel).result, full: declared ? highestNormalForm(rel) : null } as const;
    } catch (e) {
      return { error: (e as Error).message } as const;
    }
  }, [rel]);
  const nf = "ok" in report ? report.ok : null;
  const full = "ok" in report ? report.full : null;
  const status: Partial<Record<LadderLevel, LevelStatus>> = {};
  const bcnf = nf?.highest === "BCNF";
  const in4 = bcnf && full ? full.fourNF.inFourNF : false;
  const in5 = in4 && full ? full.fiveNF.inFiveNF : false;
  if (nf) {
    for (const lvl of CHECKED) status[lvl] = rank(nf.highest) >= rank(lvl) ? "met" : "not-met";
    status["4NF"] = full ? (in4 ? "met" : "not-met") : "unchecked";
    status["5NF"] = full ? (in5 ? "met" : "not-met") : "unchecked";
  }
  const highest = !nf ? null : !bcnf || !full ? nf.highest : in5 ? "5NF" : in4 ? "4NF" : "BCNF";
  const next = highest === "BCNF" ? "4NF" : highest === "4NF" ? "5NF" : null;
  const top = full ? highest === "5NF" : bcnf;
  const extra = full
    ? [
        ...full.fourNF.violations
          .filter((v) => v.kind === "mvd")
          .map((v) => ({
            nf: "4NF",
            label: "Multivalued",
            text: fmtMVD(v.mvd!),
            reason: v.reason,
          })),
        ...full.fiveNF.violations.map((v) => ({
          nf: "5NF",
          label: "Join dependency",
          text: fmtJD(v.jd),
          reason: v.reason,
        })),
      ]
    : [];
  const fixTargets: Target[] = !nf
    ? []
    : [
        ...CHECKED.filter((t) => rank(t) > rank(nf.highest)),
        ...(full && !in4 ? (["4NF"] as const) : []),
        ...(full?.fiveNF.violations.length && !in5 ? (["5NF"] as const) : []),
      ].filter((t) => !fixLevels || fixLevels.includes(t));
  return (
    <div className="space-y-5">
      <div className="space-y-4" aria-live="polite">
        {"error" in report && (
          <Callout tone="violation" title="Can't check that table">
            {report.error}
          </Callout>
        )}
        {nf && (
          <>
            <div className="overflow-x-auto pb-1">
              <NFLadder status={status} label={`Normal forms of ${rel.name}`} />
            </div>
            <Callout
              tone={top ? "fixed" : "info"}
              title={
                nf.highest === "UNF"
                  ? `${rel.name} is not even in 1NF`
                  : `${rel.name} is in ${highest}${top ? "" : `, not ${next ?? CHECKED[rank(nf.highest)]}`}`
              }
            >
              Candidate key{nf.keys.length === 1 ? "" : "s"}:{" "}
              {nf.keys.map((k) => fmtSet(k)).join(", ")}. Prime attributes: {fmtSet(nf.prime)}.{" "}
              {full
                ? `Declared: ${[...(rel.mvds ?? []).map(fmtMVD), ...(rel.jds ?? []).map(fmtJD)].join("; ")}.`
                : "4NF and 5NF depend on multivalued and join dependencies; none are declared for this table."}
            </Callout>
            {nf.violations.length + (bcnf ? extra.length : 0) > 0 && (
              <div>
                <h3 className="text-sm font-semibold">
                  {nf.violations.length + (bcnf ? extra.length : 0)} problem
                  {nf.violations.length + (bcnf ? extra.length : 0) === 1 ? "" : "s"} found
                </h3>
                <ul className="mt-2 space-y-2">
                  {nf.violations.map((v, i) => (
                    <li key={i} className="rounded-lg border border-border p-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <ToneBadge tone={violationTone[v.kind]} label={violationLabel[v.kind]} />
                        <span className="text-xs font-semibold text-muted">breaks {v.nf}</span>
                        {v.fd && <code className="font-mono font-semibold">{fmtFD(v.fd)}</code>}
                      </div>
                      <p className="mt-1.5">{v.reason}</p>
                    </li>
                  ))}
                  {bcnf &&
                    extra.map((v, i) => (
                      <li key={`x${i}`} className="rounded-lg border border-border p-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <ToneBadge tone="violation" label={v.label} />
                          <span className="text-xs font-semibold text-muted">breaks {v.nf}</span>
                          <code className="font-mono font-semibold">{v.text}</code>
                        </div>
                        <p className="mt-1.5">{v.reason}</p>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
      {nf && fixTargets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">Fix it step by step:</span>
          {fixTargets.map((t) => {
            const needs1NF = nf.highest === "UNF" && t !== "1NF";
            const cant1NF = t === "1NF" && !rel.rows?.length;
            return (
              <Button
                key={t}
                variant={fix === t ? "primary" : "secondary"}
                disabled={needs1NF || cant1NF}
                onClick={() => setFix(t)}
                aria-pressed={fix === t}
              >
                <Wand2 className="h-4 w-4" aria-hidden />
                to {t}
              </Button>
            );
          })}
          {nf.highest === "UNF" && (
            <span className="text-xs text-muted">Bring it to 1NF first, then go further.</span>
          )}
        </div>
      )}
      {fix && nf && (
        <FixPlayer key={fix} relation={rel} settings={settings} target={fix} onUse1NF={onUse1NF} />
      )}
    </div>
  );
}

/** Plays the fix of one table to one normal form. */
export function FixPlayer({
  relation,
  settings,
  target,
  onUse1NF,
}: {
  relation: Relation;
  settings?: FixSettings;
  target: Target;
  onUse1NF?: (r: Relation) => void;
}) {
  type FixResult =
    | { kind: "1nf"; oneNF: ReturnType<typeof to1NF> }
    | { kind: "split"; trace: Traced<Decomposition> }
    | { kind: "error"; error: string };
  const result = useMemo((): FixResult => {
    try {
      if (target === "1NF") return { kind: "1nf", oneNF: to1NF(relation, settings?.to1NF) };
      const naming = settings?.naming ?? {};
      const trace: Traced<Decomposition> =
        target === "2NF"
          ? decompose2NF(relation, naming)
          : target === "3NF"
            ? synthesize3NF(relation, naming)
            : target === "BCNF"
              ? decomposeBCNF(relation, naming)
              : target === "4NF"
                ? decompose4NF(relation, naming)
                : decompose5NF(relation, naming);
      return { kind: "split", trace };
    } catch (e) {
      return { kind: "error", error: (e as Error).message };
    }
  }, [relation, settings, target]);

  const method =
    target === "1NF"
      ? "Give every value its own cell"
      : target === "2NF"
        ? "Remove partial dependencies"
        : target === "3NF"
          ? "3NF synthesis from a minimal cover"
          : target === "BCNF"
            ? "Split on each determinant that isn't a key"
            : target === "4NF"
              ? "Split off each multivalued dependency"
              : "Split along the join dependency";

  return (
    <section
      aria-label={`Fix ${relation.name} to ${target}`}
      className="space-y-3 border-t border-border pt-4"
    >
      <h3 className="font-semibold">
        Fixing {relation.name} to {target}: <span className="font-normal text-muted">{method}</span>
      </h3>
      {result.kind === "error" && (
        <Callout tone="violation" title="Can't fix that table here">
          {result.error}
        </Callout>
      )}
      {result.kind === "split" && (
        <DecompositionView
          source={relation}
          trace={result.trace}
          label={`Fixing ${relation.name} to ${target}`}
        />
      )}
      {result.kind === "1nf" && (
        <>
          <StepPlayer
            label={`Bringing ${relation.name} to 1NF`}
            steps={result.oneNF.steps}
            render={(step) => {
              const snap = step.snapshot as To1NFSnapshot | undefined;
              if (!snap) return <p className="text-sm text-muted">See the explanation below.</p>;
              return (
                <div className="grid gap-4 lg:grid-cols-2">
                  {snap.relations.map((t) => (
                    <div
                      key={t.name}
                      className={snap.relations.length === 1 ? "lg:col-span-2" : ""}
                    >
                      <AnimatedTable
                        caption={`${t.name} (${t.rows.length} rows)`}
                        attrs={t.attrs}
                        rows={t.rows}
                        attrTones={Object.fromEntries(
                          (step.highlight?.attrs ?? [])
                            .filter((a) => t.attrs.includes(a))
                            .map((a) => [a, step.highlight?.tone ?? "info"]),
                        )}
                      />
                    </div>
                  ))}
                </div>
              );
            }}
          />
          {onUse1NF && result.oneNF.result.relations.length === 1 && (
            <Button variant="primary" onClick={() => onUse1NF(result.oneNF.result.relations[0])}>
              Check the new 1NF table
            </Button>
          )}
        </>
      )}
    </section>
  );
}
