import type { Metadata } from "next";
import Link from "next/link";
import { glossary } from "@/content/glossary";
import { lessonById } from "@/content/course";

export const metadata: Metadata = { title: "Glossary" };

const sorted = [...glossary].sort((a, b) => a.term.localeCompare(b.term));
const letters = [...new Set(sorted.map((g) => g.term[0].toUpperCase()))];

function lessonLabel(href: string) {
  const m = href.match(/^\/learn\/(\d+)\/(\d+)/);
  const l = m ? lessonById.get(`${m[1]}.${m[2]}`) : undefined;
  return l ? `${l.id} ${l.title}` : "the lesson";
}

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Glossary</h1>
      <p className="mt-3 max-w-[70ch] text-lg text-muted">
        Every term used in the course: first in plain English, then the precise definition, with a
        link to the lesson that teaches it.
      </p>

      <nav aria-label="Jump to letter" className="mt-6 flex flex-wrap gap-1.5">
        {letters.map((c) => (
          <a
            key={c}
            href={`#letter-${c}`}
            className="rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-sm hover:border-accent"
          >
            {c}
          </a>
        ))}
      </nav>

      {letters.map((c) => (
        <section key={c} aria-labelledby={`letter-${c}`} className="mt-10">
          <h2
            id={`letter-${c}`}
            className="scroll-mt-20 border-b border-border pb-1 text-xl font-bold"
          >
            {c}
          </h2>
          <dl className="mt-4 space-y-6">
            {sorted
              .filter((g) => g.term[0].toUpperCase() === c)
              .map((g) => (
                <div
                  key={g.id}
                  id={g.id}
                  className="scroll-mt-20 rounded-xl border border-border bg-surface p-5"
                >
                  <dt className="text-lg font-semibold">{g.term}</dt>
                  <dd className="mt-2 max-w-[70ch]">
                    <p>{g.plain}</p>
                    <p className="mt-2 text-muted">
                      <span className="font-medium text-text">Formally: </span>
                      {g.formal}
                    </p>
                    <p className="mt-3 text-sm">
                      <Link href={g.lesson} className="text-accent-text hover:underline">
                        Learn it in {lessonLabel(g.lesson)}
                      </Link>
                    </p>
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
