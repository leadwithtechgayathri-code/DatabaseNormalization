"use client";

/**
 * The challenge bank as a filterable list. Status (solved / tried) comes from saved
 * progress, shown only after hydration so the server HTML matches the first render.
 */
import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { CircleCheck, CircleDashed, RotateCcw } from "lucide-react";
import { challenges, kindLabel, type Level, type TaskKind } from "@/content/challenges/data";
import { useProgress } from "@/store/progress";
import { useHydrated } from "@/store/useHydrated";

export const levelStyle: Record<Level, string> = {
  easy: "border-fixed text-fixed-text",
  medium: "border-partial text-partial-text",
  hard: "border-violation text-violation-text",
};

export function LevelBadge({ level }: { level: Level }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${levelStyle[level]}`}
    >
      {level}
    </span>
  );
}

/** Solved / tried / new, with an icon and a text label (never colour alone). */
export function ChallengeStatus({ result }: { result: boolean | undefined }) {
  if (result === true)
    return (
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-fixed-text">
        <CircleCheck className="h-4 w-4" aria-hidden /> Solved
      </span>
    );
  if (result === false)
    return (
      <span className="inline-flex items-center gap-1 text-sm text-muted">
        <RotateCcw className="h-4 w-4" aria-hidden /> Tried
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted">
      <CircleDashed className="h-4 w-4" aria-hidden /> New
    </span>
  );
}

const modules = [...new Set(challenges.map((c) => c.module))].sort((a, b) => a - b);
const kinds = Object.keys(kindLabel) as TaskKind[];

export function ChallengeList() {
  const hydrated = useHydrated();
  const results = useProgress((s) => s.challengeResults);
  const [level, setLevel] = useState<Level | "all">("all");
  const [kind, setKind] = useState<TaskKind | "all">("all");
  const [mod, setMod] = useState<number | "all">("all");
  const [place, setPlace] = useState<"all" | "store" | "elsewhere">("all");
  const ids = { level: useId(), kind: useId(), mod: useId(), place: useId() };

  const shown = useMemo(
    () =>
      challenges.filter(
        (c) =>
          (level === "all" || c.level === level) &&
          (kind === "all" || c.task.kind === kind) &&
          (mod === "all" || c.module === mod) &&
          (place === "all" || c.place === place),
      ),
    [level, kind, mod, place],
  );
  const solved = hydrated ? challenges.filter((c) => results[c.id] === true).length : 0;

  const select = "mt-1 w-full rounded-md border border-border-strong bg-surface px-2 py-2 text-sm";
  return (
    <div className="space-y-6">
      <p className="text-lg" aria-live="polite">
        {hydrated ? (
          <>
            <strong>{solved}</strong> of {challenges.length} solved
          </>
        ) : (
          <>{challenges.length} challenges</>
        )}
      </p>

      <fieldset className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-4">
        <legend className="px-1 text-sm font-semibold">Filter</legend>
        <div>
          <label htmlFor={ids.level} className="text-sm font-medium">
            Level
          </label>
          <select
            id={ids.level}
            className={select}
            value={level}
            onChange={(e) => setLevel(e.target.value as Level | "all")}
          >
            <option value="all">All levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <div>
          <label htmlFor={ids.kind} className="text-sm font-medium">
            Type
          </label>
          <select
            id={ids.kind}
            className={select}
            value={kind}
            onChange={(e) => setKind(e.target.value as TaskKind | "all")}
          >
            <option value="all">All types</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {kindLabel[k]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={ids.mod} className="text-sm font-medium">
            Module
          </label>
          <select
            id={ids.mod}
            className={select}
            value={String(mod)}
            onChange={(e) => setMod(e.target.value === "all" ? "all" : Number(e.target.value))}
          >
            <option value="all">All modules</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                Module {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={ids.place} className="text-sm font-medium">
            Data
          </label>
          <select
            id={ids.place}
            className={select}
            value={place}
            onChange={(e) => setPlace(e.target.value as "all" | "store" | "elsewhere")}
          >
            <option value="all">All data</option>
            <option value="store">QuantixKart</option>
            <option value="elsewhere">Elsewhere</option>
          </select>
        </div>
      </fieldset>

      <p className="text-sm text-muted" aria-live="polite">
        Showing {shown.length} of {challenges.length}.
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
        {shown.map((c) => (
          <li key={c.id}>
            <Link
              href={`/challenges/${c.id}`}
              className="flex h-full flex-col gap-2 rounded-xl border border-border bg-surface p-4 hover:border-accent"
            >
              <span className="flex flex-wrap items-center gap-2">
                <LevelBadge level={c.level} />
                <span className="text-xs text-muted">
                  {kindLabel[c.task.kind]} · Module {c.module}
                  {c.place === "elsewhere" ? " · Elsewhere" : ""}
                </span>
              </span>
              <span className="font-semibold">{c.title}</span>
              <span className="mt-auto">
                <ChallengeStatus result={hydrated ? results[c.id] : undefined} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
