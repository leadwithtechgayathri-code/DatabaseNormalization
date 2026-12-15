"use client";

import { ChevronLeft, ChevronRight, Pause, Play, SkipBack } from "lucide-react";
import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Step } from "@/engine/types";
import { ToneBadge } from "@/components/ui/ToneBadge";

const SPEEDS = [0.5, 1, 1.5] as const;

/** Caption badge text per step kind (the tone gives the colour + icon). */
const kindLabel: Record<Step["kind"], string> = {
  info: "Step",
  "apply-fd": "Apply",
  "add-attr": "Add",
  "no-change": "Done",
  "found-key": "Key found",
  violation: "Violation",
  split: "Split",
  "create-relation": "New table",
  merge: "Merge",
  "chase-equate": "Chase",
  "chase-done": "Chase done",
  anomaly: "Anomaly",
};
const BASE_MS = 2400;

export interface StepPlayerProps {
  steps: Step[];
  /** Draws the visual for the current step. */
  render: (step: Step, index: number) => ReactNode;
  /** Accessible name for the player, e.g. "Closure of {OrderID}". */
  label: string;
  /** Start on this step (default 0). */
  initialIndex?: number;
}

/**
 * Plays an engine trace one step at a time (CLAUDE.md §7.1).
 * Keyboard (when the player has focus): ←/→ step, Space play/pause, R restart.
 * Each step's title + reason is shown in the caption and announced politely.
 */
export function StepPlayer({ steps, render, label, initialIndex = 0 }: StepPlayerProps) {
  const [index, setIndex] = useState(initialIndex);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const captionId = useId();

  // Clamp if the trace changes length (e.g. learner edits the input).
  const i = Math.min(index, Math.max(steps.length - 1, 0));
  const step = steps[i];
  const last = steps.length - 1;

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setIndex((n) => {
        if (n >= last) {
          setPlaying(false);
          return n;
        }
        return n + 1;
      });
    }, BASE_MS / speed);
    return () => clearInterval(t);
  }, [playing, speed, last]);

  if (!step) return <p className="text-muted">Nothing to show yet.</p>;

  const go = (n: number) => setIndex(Math.max(0, Math.min(last, n)));
  const togglePlay = () => {
    if (!playing && i >= last) setIndex(0);
    setPlaying((p) => !p);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowRight") go(i + 1);
    else if (e.key === "ArrowLeft") go(i - 1);
    else if (e.key === " " && tag !== "BUTTON") togglePlay();
    else if (e.key.toLowerCase() === "r") {
      setPlaying(false);
      go(0);
    } else return;
    e.preventDefault();
  };

  const tone =
    step.highlight?.tone ??
    (step.kind === "violation" || step.kind === "anomaly" ? "violation" : "info");

  return (
    <section
      role="group"
      aria-label={`${label} — step player. Use left and right arrow keys to step, space to play or pause, R to restart.`}
      aria-describedby={captionId}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="rounded-xl border border-border bg-surface shadow-sm"
    >
      <div className="p-4">{render(step, i)}</div>

      <div
        id={captionId}
        className="border-t border-border bg-surface-2 px-4 py-3"
        aria-live="polite"
        aria-atomic="true"
      >
        <div className="flex flex-wrap items-center gap-2">
          <ToneBadge tone={tone} label={kindLabel[step.kind]} />
          <p className="font-semibold">{step.title}</p>
        </div>
        <p className="mt-1 max-w-[70ch] text-[0.95rem] text-muted">{step.reason}</p>
      </div>

      <div className="flex flex-wrap items-center gap-1 border-t border-border px-2 py-2">
        <CtrlButton
          label="Restart"
          onClick={() => {
            setPlaying(false);
            go(0);
          }}
        >
          <SkipBack className="h-4 w-4" aria-hidden />
        </CtrlButton>
        <CtrlButton label="Back to previous step" onClick={() => go(i - 1)} disabled={i === 0}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Back</span>
        </CtrlButton>
        <CtrlButton label={playing ? "Pause" : "Play"} onClick={togglePlay} primary>
          {playing ? (
            <Pause className="h-4 w-4" aria-hidden />
          ) : (
            <Play className="h-4 w-4" aria-hidden />
          )}
        </CtrlButton>
        <CtrlButton label="Next step" onClick={() => go(i + 1)} disabled={i === last}>
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </CtrlButton>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-muted tabular-nums">
            Step {i + 1} of {steps.length}
          </span>
          <label className="sr-only" htmlFor={`${captionId}-speed`}>
            Playback speed
          </label>
          <select
            id={`${captionId}-speed`}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value) as (typeof SPEEDS)[number])}
            className="h-9 rounded-md border border-border-strong bg-surface px-2 text-sm"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}

function CtrlButton({
  label,
  children,
  primary,
  ...rest
}: {
  label: string;
  children: ReactNode;
  primary?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-md px-2 text-sm font-medium disabled:opacity-40 ${
        primary ? "bg-accent text-on-accent hover:opacity-90" : "text-text hover:bg-surface-2"
      }`}
    >
      {children}
    </button>
  );
}
