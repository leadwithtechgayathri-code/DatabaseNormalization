import Link from "next/link";
import { BookOpen, Building2, Dumbbell, Lightbulb, ListChecks, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

function Panel({
  icon,
  title,
  tone,
  level = 3,
  children,
}: {
  icon: ReactNode;
  title: string;
  tone: string;
  /** Heading level: 2 when the panel comes before the screen's own heading. */
  level?: 2 | 3;
  children: ReactNode;
}) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <aside className={`rounded-xl border-l-4 bg-surface p-4 shadow-sm ${tone}`}>
      <H className="flex items-center gap-2 font-semibold">
        {icon}
        {title}
      </H>
      <div className="mt-2 text-[0.97rem]">{children}</div>
    </aside>
  );
}

/** Links to the earlier ideas this lesson relies on (CLAUDE.md §1.1). */
export function YouWillNeed({ items }: { items: { href: string; label: string }[] }) {
  return (
    <Panel
      icon={<BookOpen className="h-5 w-5 text-accent-text" aria-hidden />}
      title="You'll need"
      tone="border-accent"
      level={2}
    >
      {items.length === 0 ? (
        <p>Nothing — this lesson starts from zero.</p>
      ) : (
        <ul className="list-disc space-y-1 pl-5">
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="text-accent-text underline underline-offset-2">
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function SummaryCard({ points }: { points: ReactNode[] }) {
  return (
    <Panel
      icon={<ListChecks className="h-5 w-5 text-fixed-text" aria-hidden />}
      title="Summary"
      tone="border-fixed"
    >
      <ul className="list-disc space-y-1 pl-5">
        {points.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
    </Panel>
  );
}

export function CommonMistakes({ items }: { items: { mistake: ReactNode; fix: ReactNode }[] }) {
  return (
    <Panel
      icon={<TriangleAlert className="h-5 w-5 text-violation-text" aria-hidden />}
      title="Common mistakes"
      tone="border-violation"
    >
      <ul className="space-y-3">
        {items.map((m, i) => (
          <li key={i}>
            <p className="font-medium">
              <span className="sr-only">Mistake: </span>✗ {m.mistake}
            </p>
            <p className="text-muted">
              <span className="sr-only">Instead: </span>✓ {m.fix}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function InIndustry({ children }: { children: ReactNode }) {
  return (
    <Panel
      icon={<Building2 className="h-5 w-5 text-fk-text" aria-hidden />}
      title="In industry"
      tone="border-fk"
    >
      {children}
    </Panel>
  );
}

/** End-of-module transfer exercise on a non-e-commerce schema (practice only). */
export function TryItElsewhere({
  title,
  children,
  solution,
}: {
  title: string;
  children: ReactNode;
  solution: ReactNode;
}) {
  return (
    <Panel
      icon={<Dumbbell className="h-5 w-5 text-transitive-text" aria-hidden />}
      title={`Try it elsewhere: ${title}`}
      tone="border-transitive"
    >
      {children}
      <details className="mt-3 rounded-lg border border-border p-3">
        <summary className="cursor-pointer font-medium">
          <Lightbulb className="mr-1 inline h-4 w-4" aria-hidden /> Show a worked answer
        </summary>
        <div className="mt-2">{solution}</div>
      </details>
    </Panel>
  );
}
