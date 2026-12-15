import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Lock } from "lucide-react";
import { course, lessonHref } from "@/content/course";
import { ContinueCard } from "@/components/progress/ContinueCard";
import { LessonDone, ModuleProgress } from "@/components/progress/ModuleProgress";

export const metadata: Metadata = { title: "Learn" };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">The course</h1>
      <p className="mt-3 max-w-[70ch] text-lg text-muted">
        Thirteen modules take QuantixKart&apos;s database from one messy sheet to a clean design.
        Start at Module 0 — no database knowledge needed.
      </p>
      <div className="mt-6">
        <ContinueCard />
      </div>

      <ol className="mt-10 grid gap-5 md:grid-cols-2">
        {course.map((m) => {
          const minutes = m.lessons.reduce((t, l) => t + l.minutes, 0);
          return (
            <li
              key={m.n}
              className={`flex flex-col rounded-xl border border-border bg-surface p-5 ${m.available ? "" : "opacity-80"}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">
                  <span className="text-muted">Module {m.n} · </span>
                  {m.title}
                </h2>
                <span className="inline-flex items-center gap-1 text-sm text-muted">
                  <Clock className="h-4 w-4" aria-hidden />
                  {m.lessons.length} lessons · ~{minutes} min
                </span>
              </div>
              <p className="mt-2 text-muted">{m.blurb}</p>

              <ol className="mt-4 space-y-1.5">
                {m.lessons.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3">
                    {m.available ? (
                      <Link href={lessonHref(l)} className="text-accent-text hover:underline">
                        <span className="font-mono text-sm">{l.id}</span> {l.title}
                      </Link>
                    ) : (
                      <span className="text-muted">
                        <span className="font-mono text-sm">{l.id}</span> {l.title}
                      </span>
                    )}
                    <LessonDone id={l.id} />
                  </li>
                ))}
              </ol>

              <div className="mt-auto pt-5">
                {m.available ? (
                  <ModuleProgress lessonIds={m.lessons.map((l) => l.id)} />
                ) : (
                  <p className="inline-flex items-center gap-1.5 text-sm text-muted">
                    <Lock className="h-4 w-4" aria-hidden /> Coming in a later release
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
