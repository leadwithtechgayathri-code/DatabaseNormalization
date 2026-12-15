"use client";

import { CircleCheck } from "lucide-react";
import { useProgress } from "@/store/progress";
import { useHydrated } from "@/store/useHydrated";

/** Completion bar for one module's lessons. */
export function ModuleProgress({ lessonIds }: { lessonIds: string[] }) {
  const hydrated = useHydrated();
  const completed = useProgress((s) => s.completedLessons);
  const done = hydrated ? lessonIds.filter((id) => completed.includes(id)).length : 0;
  const pct = lessonIds.length ? Math.round((done / lessonIds.length) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-border"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Module completion"
      >
        <div className="h-full rounded-full bg-fixed" style={{ width: `${pct}%` }} />
      </div>
      <span className="inline-flex min-w-[4.5rem] items-center justify-end gap-1 text-sm text-muted">
        {pct === 100 && <CircleCheck className="h-4 w-4 text-fixed-text" aria-hidden />}
        {pct}% done
      </span>
    </div>
  );
}

/** A small check mark for a completed lesson. */
export function LessonDone({ id }: { id: string }) {
  const hydrated = useHydrated();
  const done = useProgress((s) => s.completedLessons.includes(id));
  if (!hydrated || !done) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-fixed-text">
      <CircleCheck className="h-3.5 w-3.5" aria-hidden /> Done
    </span>
  );
}
