"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, CircleCheck } from "lucide-react";
import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useProgress } from "@/store/progress";
import { Button } from "@/components/ui/Button";
import { YouWillNeed } from "./parts";
import { StoreMap } from "./StoreMap";

export type Layer = "intuition" | "visual" | "formal" | "practice" | "wrap-up";

const layerLabel: Record<Layer, string> = {
  intuition: "Intuition",
  visual: "See it",
  formal: "Formal",
  practice: "Practice",
  "wrap-up": "Wrap-up",
};

export interface ScreenProps {
  title: string;
  /** Which of the four teaching layers this screen is (CLAUDE.md §1.2). */
  layer?: Layer;
  /** The interactive/visual half (≈55%). Omit for text-only screens. */
  visual?: ReactNode;
  children: ReactNode;
}

/** One idea per screen. Text on the left (≈45%), visual on the right; stacks on mobile, text first. */
export function Screen({ title, layer, visual, children }: ScreenProps) {
  return (
    <div className={visual ? "grid gap-6 lg:grid-cols-[45fr_55fr] lg:gap-10" : ""}>
      <div className="lesson-prose max-w-[70ch] space-y-4">
        {layer && (
          <p className="text-xs font-semibold tracking-wider text-accent-text uppercase">
            {layerLabel[layer]}
          </p>
        )}
        <h2 className="!mt-1 text-2xl font-bold">{title}</h2>
        {children}
      </div>
      {visual && <div className="min-w-0 space-y-4">{visual}</div>}
    </div>
  );
}

export interface LessonShellProps {
  /** Stable id for progress, e.g. "0.3". */
  id: string;
  moduleTitle: string;
  title: string;
  prev?: { href: string; label: string };
  next?: { href: string; label: string };
  /** Shown on the first screen as the "You'll need" box. */
  needs?: { href: string; label: string }[];
  /** Module number, for the store map. */
  module?: number;
  children: ReactNode;
}

/**
 * Guided lesson flow (CLAUDE.md §1.3): Next/Back between screens, a progress bar,
 * and the lesson marked complete when the learner reaches the last screen.
 */
export function LessonShell({
  id,
  moduleTitle,
  title,
  prev,
  next,
  needs = [],
  module = 0,
  children,
}: LessonShellProps) {
  const screens = Children.toArray(children).filter(isValidElement) as ReactElement<ScreenProps>[];
  const [i, setI] = useState(0);
  const completeLesson = useProgress((s) => s.completeLesson);
  const done = useProgress((s) => s.completedLessons.includes(id));
  const headingRef = useRef<HTMLDivElement>(null);
  const last = screens.length - 1;

  useEffect(() => {
    if (i === last) completeLesson(id);
  }, [i, last, id, completeLesson]);

  const go = (n: number) => {
    setI(n);
    headingRef.current?.focus();
    headingRef.current?.scrollIntoView({ block: "start" });
  };

  return (
    <article className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div ref={headingRef} tabIndex={-1} className="scroll-mt-20 outline-none">
        <p className="text-sm font-medium text-accent-text">{moduleTitle}</p>
        <h1 className="mt-1 flex flex-wrap items-center gap-2 text-3xl font-bold">
          {title}
          {done && (
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-fixed-text">
              <CircleCheck className="h-4 w-4" aria-hidden /> Completed
            </span>
          )}
        </h1>
        <div className="mt-4 flex items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
            role="progressbar"
            aria-label="Lesson progress"
            aria-valuemin={1}
            aria-valuemax={screens.length}
            aria-valuenow={i + 1}
            aria-valuetext={`Screen ${i + 1} of ${screens.length}`}
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${((i + 1) / screens.length) * 100}%` }}
            />
          </div>
          <span className="text-sm text-muted tabular-nums">
            {i + 1} / {screens.length}
          </span>
        </div>
      </div>

      {i === 0 && (
        <div className="mt-6 max-w-[70ch]">
          <YouWillNeed items={needs} />
        </div>
      )}

      <div className="mt-8">{screens[i]}</div>

      <nav
        aria-label="Lesson screens"
        className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6"
      >
        {i > 0 ? (
          <Button onClick={() => go(i - 1)}>
            <ChevronLeft className="h-4 w-4" aria-hidden /> Back
          </Button>
        ) : prev ? (
          <Link
            href={prev.href}
            className="inline-flex items-center gap-1 text-sm text-accent-text underline underline-offset-2"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden /> {prev.label}
          </Link>
        ) : (
          <span />
        )}
        {i < last ? (
          <Button variant="primary" onClick={() => go(i + 1)}>
            Next: {screens[i + 1].props.title} <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
        ) : next ? (
          <Link
            href={next.href}
            className="inline-flex min-h-10 items-center gap-1 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:opacity-90"
          >
            Next lesson: {next.label} <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : (
          <Link href="/learn" className="text-sm text-accent-text underline underline-offset-2">
            Back to the course map
          </Link>
        )}
      </nav>
      <div className="mt-8">
        <StoreMap module={module} lesson={Number(id.split(".")[1])} defaultOpen={false} />
      </div>
    </article>
  );
}
