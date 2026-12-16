"use client";

/**
 * One challenge: the table and its rules, an answer input for the task, grading by the
 * engine (content/challenges/grade.ts), the result saved to progress, and a worked
 * solution that replays the engine's trace.
 */
import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { ChaseTableau } from "@/components/viz/ChaseTableau";
import { ClosureStepper } from "@/components/viz/ClosureStepper";
import { DecompositionView } from "@/components/viz/DecompositionView";
import { KeyFinder } from "@/components/viz/KeyFinder";
import { NFReport } from "@/components/viz/NFDetector";
import { StepPlayer } from "@/components/viz/StepPlayer";
import { MinimalCoverSteps } from "@/components/lesson/presets/closure";
import { challengeById, challenges, kindLabel, type Challenge } from "@/content/challenges/data";
import {
  answerText,
  challengeRelation,
  classifyOptions,
  engineDecomposition,
  grade,
  nfOptions,
  type Answer,
  type Feedback,
} from "@/content/challenges/grade";
import { presetById } from "@/datasets/detectorPresets";
import { lessonHref, course } from "@/content/course";
import { classifyFD } from "@/engine/normalForms";
import { parseFDs } from "@/engine/parse";
import { isDependencyPreserving } from "@/engine/preservation";
import type { Attr, Relation } from "@/engine/types";
import { fmtFD, fmtJD, fmtMVD, fmtSchema, fmtSet } from "@/engine/util";
import { useProgress } from "@/store/progress";
import { useHydrated } from "@/store/useHydrated";
import { ChallengeStatus, LevelBadge } from "./ChallengeList";

/* ------------------------------------------------------------------ */
/* Inputs                                                               */
/* ------------------------------------------------------------------ */

function AttrPicker({
  attrs,
  picked,
  onToggle,
  legend,
}: {
  attrs: Attr[];
  picked: Attr[];
  onToggle: (a: Attr) => void;
  legend: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {attrs.map((a) => {
          const on = picked.includes(a);
          return (
            <button
              key={a}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(a)}
              className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
                on ? "border-accent bg-accent text-on-accent" : "border-border-strong bg-surface"
              }`}
            >
              {a}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Choice({
  options,
  value,
  onChange,
  legend,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  legend: string;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${
              value === o.value ? "border-accent bg-surface-2" : "border-border-strong bg-surface"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const toggle = (xs: Attr[], a: Attr) => (xs.includes(a) ? xs.filter((x) => x !== a) : [...xs, a]);

/** What the learner has entered so far, for any kind of task. */
export interface Draft {
  attrs: Attr[];
  keys: Attr[][];
  choice: string;
  text: string;
}
export const emptyDraft: Draft = { attrs: [], keys: [], choice: "", text: "" };

/** The gradable answer in a draft, or null while it is still empty. */
export function draftAnswer(c: Challenge, d: Draft): Answer | null {
  const t = c.task;
  switch (t.kind) {
    case "closure":
      return { kind: t.kind, attrs: d.attrs };
    case "keys":
      return d.keys.length ? { kind: t.kind, keys: d.keys } : null;
    case "superkey":
    case "implies":
    case "lossless":
    case "preserving":
      return d.choice ? { kind: t.kind, yes: d.choice === "yes" } : null;
    case "classify":
    case "nf":
      return d.choice ? { kind: t.kind, choice: d.choice } : null;
    case "cover":
    case "decompose":
      return d.text.trim() ? { kind: t.kind, text: d.text } : null;
  }
}

/** The answer input for a challenge (controlled: the draft lives in the parent). */
function AnswerInput({
  c,
  rel,
  draft,
  update,
}: {
  c: Challenge;
  rel: Relation;
  draft: Draft;
  update: (f: (d: Draft) => Draft) => void;
}) {
  const t = c.task;
  const textId = useId();
  const ordered = (xs: Attr[]) => rel.attrs.filter((a) => xs.includes(a));
  const toggleAttr = (a: Attr) => update((d) => ({ ...d, attrs: toggle(d.attrs, a) }));
  const choose = (v: string) => update((d) => ({ ...d, choice: v }));

  switch (t.kind) {
    case "closure":
      return (
        <AttrPicker
          legend={`Select every column in ${fmtSet(t.x)}⁺`}
          attrs={rel.attrs}
          picked={draft.attrs}
          onToggle={toggleAttr}
        />
      );
    case "keys":
      return (
        <div className="space-y-3">
          <AttrPicker
            legend="Pick the columns of one key, then add it"
            attrs={rel.attrs}
            picked={draft.attrs}
            onToggle={toggleAttr}
          />
          <Button
            disabled={!draft.attrs.length}
            onClick={() =>
              update((d) => ({ ...d, keys: [...d.keys, ordered(d.attrs)], attrs: [] }))
            }
          >
            <Plus className="h-4 w-4" aria-hidden /> Add key{" "}
            {draft.attrs.length ? fmtSet(ordered(draft.attrs)) : ""}
          </Button>
          <div>
            <p className="text-sm font-semibold">Your keys</p>
            {draft.keys.length === 0 ? (
              <p className="text-sm text-muted">None yet.</p>
            ) : (
              <ul className="mt-1 flex flex-wrap gap-2">
                {draft.keys.map((k, i) => (
                  <li
                    key={i}
                    className="inline-flex items-center gap-1 rounded-md border border-border-strong px-2 py-1 font-mono text-sm"
                  >
                    {fmtSet(k)}
                    <button
                      type="button"
                      aria-label={`Remove ${fmtSet(k)}`}
                      className="rounded p-0.5 hover:bg-surface-2"
                      onClick={() =>
                        update((d) => ({ ...d, keys: d.keys.filter((_, j) => j !== i) }))
                      }
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      );
    case "superkey":
    case "implies":
    case "lossless":
    case "preserving":
      return (
        <Choice
          legend="Your answer"
          options={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ]}
          value={draft.choice}
          onChange={choose}
        />
      );
    case "classify":
      return (
        <Choice
          legend="This dependency is…"
          options={classifyOptions}
          value={draft.choice}
          onChange={choose}
        />
      );
    case "nf":
      return (
        <Choice
          legend="Highest normal form"
          options={nfOptions(rel).map((n) => ({
            value: n,
            label: n === "UNF" ? "Not even 1NF" : n,
          }))}
          value={draft.choice}
          onChange={choose}
        />
      );
    case "cover":
    case "decompose":
      return (
        <div>
          <label htmlFor={textId} className="text-sm font-semibold">
            {t.kind === "cover"
              ? "Your minimal cover — one rule per line, like A, B -> C"
              : "Your tables — one per line, like Orders(OrderID, OrderDate)"}
          </label>
          <textarea
            id={textId}
            value={draft.text}
            spellCheck={false}
            onChange={(e) => {
              const text = e.target.value;
              update((d) => ({ ...d, text }));
            }}
            className="mt-1 h-36 w-full rounded-md border border-border-strong bg-surface p-2 font-mono text-sm"
          />
        </div>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Worked solutions                                                     */
/* ------------------------------------------------------------------ */

function PreservationSolution({ rel, parts }: { rel: Relation; parts: Attr[][] }) {
  const trace = useMemo(() => isDependencyPreserving(rel, parts), [rel, parts]);
  return (
    <StepPlayer
      steps={trace.steps}
      label={`Dependency preservation test for ${rel.name}`}
      render={(step) =>
        step.highlight?.attrs?.length ? (
          <p className="font-mono text-sm">{fmtSet(step.highlight.attrs)}</p>
        ) : null
      }
    />
  );
}

function Solution({ c, rel }: { c: Challenge; rel: Relation }) {
  const t = c.task;
  switch (t.kind) {
    case "closure":
    case "superkey":
      return <ClosureStepper attrs={rel.attrs} fds={rel.fds} initial={t.x} editable={false} />;
    case "implies": {
      const p = parseFDs(t.fd);
      const lhs = p.ok ? p.fds[0].lhs : [];
      return <ClosureStepper attrs={rel.attrs} fds={rel.fds} initial={lhs} editable={false} />;
    }
    case "keys":
      return <KeyFinder relation={rel} />;
    case "classify": {
      const p = parseFDs(t.fd);
      return (
        <div className="space-y-4">
          {p.ok && <Callout tone="info">{classifyFD(p.fds[0], rel).reason}</Callout>}
          <KeyFinder relation={rel} />
        </div>
      );
    }
    case "nf":
      return (
        <NFReport
          relation={rel}
          settings={"dataset" in c.source ? presetById.get(c.source.dataset) : undefined}
        />
      );
    case "cover":
      return <MinimalCoverSteps fds={rel.fds} />;
    case "decompose":
      return (
        <DecompositionView
          source={rel}
          trace={engineDecomposition(c, t.target)}
          label={`Decomposing ${rel.name} to ${t.target}`}
          showRows={!!rel.rows?.length}
        />
      );
    case "lossless":
      return <ChaseTableau relation={rel} parts={t.parts} label={`Chase for ${rel.name}`} />;
    case "preserving":
      return <PreservationSolution rel={rel} parts={t.parts.map((p) => p.attrs)} />;
  }
}

/* ------------------------------------------------------------------ */
/* The page                                                             */
/* ------------------------------------------------------------------ */

function lessonFor(module: number) {
  const m = course.find((x) => x.n === module);
  return m?.available
    ? { href: lessonHref(m.lessons[0]), label: `Module ${m.n}: ${m.title}` }
    : null;
}

export function ChallengeView({ id }: { id: string }) {
  const c = challengeById.get(id)!;
  const rel = useMemo(() => challengeRelation(c), [c]);
  const hydrated = useHydrated();
  const saved = useProgress((s) => s.challengeResults[id]);
  const setResult = useProgress((s) => s.setChallengeResult);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const answer = draftAnswer(c, draft);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [showSolution, setShowSolution] = useState(false);

  const index = challenges.findIndex((x) => x.id === id);
  const prev = challenges[index - 1];
  const next = challenges[index + 1];
  const lesson = lessonFor(c.module);
  const parts = c.task.kind === "lossless" || c.task.kind === "preserving" ? c.task.parts : [];

  const check = () => {
    if (!answer) return;
    const f = grade(c, answer);
    setFeedback(f);
    // Once solved, a later wrong attempt doesn't un-solve it.
    if (f.correct || saved !== true) setResult(id, f.correct);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <LevelBadge level={c.level} />
        <span className="text-sm text-muted">
          {kindLabel[c.task.kind]} · Module {c.module} ·{" "}
          {c.place === "store" ? "QuantixKart" : "Elsewhere"}
        </span>
        <span className="ml-auto">
          <ChallengeStatus result={hydrated ? saved : undefined} />
        </span>
      </div>

      <p className="max-w-[70ch] text-lg">{c.prompt}</p>

      <section
        aria-label="The table and its rules"
        className="space-y-2 rounded-xl border border-border bg-surface p-4"
      >
        <p className="font-mono text-sm font-semibold break-words">
          {fmtSchema(rel.name, rel.attrs)}
        </p>
        {rel.fds.length > 0 && (
          <ul className="space-y-0.5 font-mono text-sm" aria-label="Functional dependencies">
            {rel.fds.map((fd, i) => (
              <li key={i}>{fmtFD(fd)}</li>
            ))}
          </ul>
        )}
        {(rel.mvds ?? []).length > 0 && (
          <ul className="space-y-0.5 font-mono text-sm" aria-label="Multivalued dependencies">
            {rel.mvds!.map((m, i) => (
              <li key={i}>{fmtMVD(m)}</li>
            ))}
          </ul>
        )}
        {(rel.jds ?? []).length > 0 && (
          <ul className="space-y-0.5 font-mono text-sm" aria-label="Join dependencies">
            {rel.jds!.map((j, i) => (
              <li key={i}>{fmtJD(j)}</li>
            ))}
          </ul>
        )}
        {parts.length > 0 && (
          <div>
            <p className="text-sm font-semibold">The split</p>
            <ul className="font-mono text-sm">
              {parts.map((p) => (
                <li key={p.name}>{fmtSchema(p.name, p.attrs)}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-label="Your answer" className="space-y-4">
        <AnswerInput
          c={c}
          rel={rel}
          draft={draft}
          update={(f) => {
            setDraft(f);
            setFeedback(null);
          }}
        />
        <Button variant="primary" onClick={check} disabled={!answer}>
          Check answer
        </Button>
        <div aria-live="polite">
          {feedback && (
            <Callout tone={feedback.correct ? "fixed" : "violation"} title={feedback.summary}>
              {feedback.details.length > 0 && (
                <ul className="list-disc space-y-1 pl-5">
                  {feedback.details.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              )}
            </Callout>
          )}
        </div>
      </section>

      <section aria-label="Worked solution" className="space-y-4">
        <Button onClick={() => setShowSolution((s) => !s)} aria-expanded={showSolution}>
          {showSolution ? (
            <EyeOff className="h-4 w-4" aria-hidden />
          ) : (
            <Eye className="h-4 w-4" aria-hidden />
          )}
          {showSolution ? "Hide worked solution" : "Show worked solution"}
        </Button>
        {showSolution && (
          <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
            <div>
              <p className="text-sm font-semibold">Answer</p>
              <p className="font-mono text-sm whitespace-pre-line">{answerText(c)}</p>
            </div>
            <Solution c={c} rel={rel} />
            {lesson && (
              <p className="text-sm">
                Revisit:{" "}
                <Link href={lesson.href} className="underline underline-offset-2">
                  {lesson.label}
                </Link>
              </p>
            )}
          </div>
        )}
      </section>

      <nav
        aria-label="Other challenges"
        className="flex flex-wrap justify-between gap-3 border-t border-border pt-4"
      >
        {prev ? (
          <Link
            href={`/challenges/${prev.id}`}
            className="inline-flex items-center gap-1 text-sm underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> {prev.title}
          </Link>
        ) : (
          <span />
        )}
        <Link href="/challenges" className="text-sm underline">
          All challenges
        </Link>
        {next ? (
          <Link
            href={`/challenges/${next.id}`}
            className="inline-flex items-center gap-1 text-sm underline"
          >
            {next.title} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
