"use client";

import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { allLessons, course, lessonById, lessonHref } from "@/content/course";
import { useProgress } from "@/store/progress";
import { useHydrated } from "@/store/useHydrated";

const live = course.filter((m) => m.available).flatMap((m) => m.lessons);

/** The first not-yet-completed lesson after the last one visited. */
function nextLesson(completed: string[], last: string | null) {
  const done = new Set(completed);
  const start = last
    ? Math.max(
        0,
        live.findIndex((l) => l.id === last),
      )
    : 0;
  return live.slice(start).find((l) => !done.has(l.id)) ?? live.find((l) => !done.has(l.id));
}

/** "Continue where you left off" (CLAUDE.md §11). Shows "Start from zero" for new learners. */
export function ContinueCard({ compact = false }: { compact?: boolean }) {
  const hydrated = useHydrated();
  const completed = useProgress((s) => s.completedLessons);
  const last = useProgress((s) => s.lastLesson);

  const started = hydrated && (completed.length > 0 || last !== null);
  const target = started ? nextLesson(completed, last) : live[0];
  const doneCount = hydrated ? completed.filter((id) => lessonById.has(id)).length : 0;

  if (!started || !target) {
    return (
      <Link
        href={lessonHref(live[0])}
        className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90"
      >
        <Play className="h-4 w-4" aria-hidden />
        {started ? "Review from the start" : "Start from zero"}
      </Link>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface ${compact ? "p-4" : "p-5"}`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-muted">Continue where you left off</p>
        <p className="mt-1 font-semibold">
          {target.id} {target.title}
        </p>
        <p className="mt-1 text-sm text-muted">
          {doneCount} of {allLessons.length} lessons completed
        </p>
      </div>
      <Link
        href={lessonHref(target)}
        className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 font-semibold text-on-accent hover:opacity-90"
      >
        Continue <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}
