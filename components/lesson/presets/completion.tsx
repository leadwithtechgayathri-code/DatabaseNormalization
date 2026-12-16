"use client";

/**
 * 12.2 — the learner's progress and a certificate-style completion screen.
 * Everything stays in this browser: progress comes from localStorage, and the name
 * typed for the certificate is kept only in the page (it is never saved or sent).
 */
import { useId, useState } from "react";
import { Award, CircleCheck, Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { site } from "@/config/site";
import { allLessons, course } from "@/content/course";
import { useProgress } from "@/store/progress";
import { useHydrated } from "@/store/useHydrated";

function useCourseProgress() {
  const hydrated = useHydrated();
  const completed = useProgress((s) => s.completedLessons);
  const scores = useProgress((s) => s.quizScores);
  const done = hydrated ? allLessons.filter((l) => completed.includes(l.id)) : [];
  const checks = hydrated
    ? allLessons.map((l) => scores[l.id]).filter((x): x is number => x !== undefined)
    : [];
  const average = checks.length ? checks.reduce((s, x) => s + x, 0) / checks.length : null;
  return { hydrated, done, checks, average, total: allLessons.length };
}

/** Lessons completed per module and the average "Check yourself" score. */
export function ProgressSummary() {
  const { hydrated, done, checks, average, total } = useCourseProgress();
  if (!hydrated) return <p className="text-sm text-muted">Loading your progress…</p>;
  return (
    <div className="space-y-4">
      <p>
        <strong>
          {done.length} of {total}
        </strong>{" "}
        lessons completed
        {average !== null && (
          <>
            {" "}
            · average <strong>{Math.round(average * 100)}%</strong> on {checks.length} “Check
            yourself” quizzes
          </>
        )}
        .
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {course.map((m) => {
          const n = m.lessons.filter((l) => done.some((d) => d.id === l.id)).length;
          const all = n === m.lessons.length;
          return (
            <li
              key={m.n}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm"
            >
              <span>
                <span className="font-semibold">Module {m.n}</span> · {m.title}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {all && <CircleCheck className="h-4 w-4 text-fixed-text" aria-hidden />}
                {n}/{m.lessons.length}
                <span className="sr-only">{all ? " lessons, complete" : " lessons"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A printable certificate with the learner's typed name. Nothing is saved. */
export function Certificate() {
  const { hydrated, done, total } = useCourseProgress();
  const [name, setName] = useState("");
  const inputId = useId();
  const remaining = total - done.length;
  const date = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <label htmlFor={inputId} className="mb-1 block text-sm font-semibold">
          Your name, as it should appear
        </label>
        <input
          id={inputId}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="off"
          className="w-full max-w-sm rounded-md border border-border-strong bg-surface px-3 py-2"
        />
        <p className="mt-1 text-xs text-muted">
          Kept only on this page — it isn’t saved or sent anywhere.
        </p>
      </div>
      {hydrated && remaining > 0 && (
        <Callout tone="info" title="Not finished yet">
          {remaining} lesson{remaining === 1 ? "" : "s"} still to complete. The certificate says how
          many you have finished.
        </Callout>
      )}
      <section
        aria-label="Certificate of completion"
        className="print-certificate rounded-xl border-4 border-double border-accent bg-surface p-6 text-center shadow-sm"
      >
        <Award className="mx-auto h-10 w-10 text-accent" aria-hidden />
        <p className="mt-2 text-xs font-semibold tracking-widest text-muted uppercase">
          Certificate of completion
        </p>
        <p className="mt-4 text-sm">This is to certify that</p>
        <p className="mt-1 min-h-9 border-b border-border text-2xl font-semibold">
          {name.trim() || "Your name"}
        </p>
        <p className="mt-3 text-sm">
          {!hydrated
            ? "has worked through "
            : remaining === 0
              ? `has completed all ${total} lessons of `
              : `has completed ${done.length} of ${total} lessons of `}
          <strong>{site.name}</strong>: {site.tagline.toLowerCase()}, from “What is a table?” to
          normalizing a whole online store to BCNF and 4NF.
        </p>
        <p className="mt-4 text-xs text-muted">
          {date} · Course by {site.author}
        </p>
      </section>
      <Button variant="primary" onClick={() => window.print()} className="print:hidden">
        <Printer className="h-4 w-4" aria-hidden /> Print or save as PDF
      </Button>
    </div>
  );
}
