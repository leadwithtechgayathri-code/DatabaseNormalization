import Link from "next/link";
import { BookOpen, Briefcase, GraduationCap, RefreshCw } from "lucide-react";
import { site } from "@/config/site";
import { course, lessonHref } from "@/content/course";
import { HeroSplit } from "@/components/landing/HeroSplit";
import { ContinueCard } from "@/components/progress/ContinueCard";
import { ScrollX } from "@/components/ui/ScrollX";
import { NFLadder } from "@/components/lesson/NFLadder";

const learn = [
  "Spot redundancy and the insertion, update and deletion anomalies it causes.",
  "Find every key of a table and read its functional dependencies.",
  "Name a table's normal form — 1NF, 2NF, 3NF, BCNF, 4NF — and say exactly why.",
  "Split a table into clean tables without losing data or rules.",
  "Know when real systems choose to denormalize, and what it costs.",
];

const audience = [
  {
    icon: BookOpen,
    title: "Complete beginners",
    text: "No database knowledge needed. Module 0 starts with “what is a table?”.",
  },
  {
    icon: GraduationCap,
    title: "Students",
    text: "Every textbook term, with animated, step-by-step examples and quizzes.",
  },
  {
    icon: Briefcase,
    title: "Freshers",
    text: "Practise the questions interviews ask, with reasons for every answer.",
  },
  {
    icon: RefreshCw,
    title: "Working developers",
    text: "A quick, precise refresher — and the trade-offs you meet in production.",
  },
];

export default function Home() {
  const live = course.filter((m) => m.available);
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="font-medium text-accent-text">{site.tagline}</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
            Help QuantixKart fix its messy database.
          </h1>
          <p className="mt-6 max-w-[60ch] text-lg text-muted">
            QuantixKart is a small online store that keeps every order in one big spreadsheet.
            Prices disagree, customers vanish, and new products can&apos;t be added. You&apos;ll
            start from &ldquo;what is a table?&rdquo; and finish able to normalize any design — step
            by step, with every step explained.
          </p>
          <div className="mt-8">
            <ContinueCard />
          </div>
          <p className="mt-4 text-sm text-muted">
            Free · no sign-up · your progress stays in this browser
          </p>
        </div>
        <HeroSplit />
      </section>

      <section className="border-t border-border py-12" aria-labelledby="ladder">
        <h2 id="ladder" className="text-2xl font-bold">
          The normal-form ladder
        </h2>
        <p className="mt-2 max-w-[70ch] text-muted">
          Each step up removes one kind of repeated fact. You&apos;ll climb every rung on
          QuantixKart&apos;s own data.
        </p>
        <ScrollX label="Normal-form ladder" className="mt-6 pb-2">
          <NFLadder />
        </ScrollX>
      </section>

      <section className="grid gap-10 border-t border-border py-12 md:grid-cols-2">
        <div>
          <h2 className="text-2xl font-bold">What you&apos;ll learn</h2>
          <ul className="mt-4 space-y-3">
            {learn.map((t) => (
              <li key={t} className="flex gap-3">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">
            Live now: {live.map((m) => `Module ${m.n}`).join(", ")} ·{" "}
            <Link href="/learn" className="text-accent-text underline">
              See the full course
            </Link>
          </p>
        </div>
        <div>
          <h2 className="text-2xl font-bold">Who it&apos;s for</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {audience.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-xl border border-border bg-surface p-4">
                <Icon className="h-5 w-5 text-accent-text" aria-hidden />
                <p className="mt-2 font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-border py-12 text-center">
        <h2 className="text-2xl font-bold">Ready?</h2>
        <p className="mt-2 text-muted">The first lesson takes about eight minutes.</p>
        <Link
          href={lessonHref(live[0].lessons[0])}
          className="mt-6 inline-flex rounded-lg bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90"
        >
          Start lesson 0.1
        </Link>
      </section>
    </div>
  );
}
