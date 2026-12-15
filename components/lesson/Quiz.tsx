"use client";

import { CircleCheck, CircleX, RotateCcw } from "lucide-react";
import { useId, useState } from "react";
import { useProgress } from "@/store/progress";
import { Button } from "@/components/ui/Button";

export interface QuizOption {
  text: React.ReactNode;
  correct: boolean;
  /** Why this option is right or wrong — shown for every option after answering. */
  explanation: React.ReactNode;
}

export interface QuizQuestion {
  id: string;
  prompt: React.ReactNode;
  /** "Select all that apply" when true. */
  multi?: boolean;
  options: QuizOption[];
}

/** "Check yourself" quiz (CLAUDE.md §7.11). Saves the score to progress. */
export function Quiz({
  id,
  questions,
  title = "Check yourself",
}: {
  id: string;
  questions: QuizQuestion[];
  title?: string;
}) {
  const [results, setResults] = useState<Record<string, boolean>>({});
  const setQuizScore = useProgress((s) => s.setQuizScore);
  const answered = Object.keys(results).length;
  const correct = Object.values(results).filter(Boolean).length;

  const record = (qid: string, ok: boolean | null) => {
    const next = { ...results };
    if (ok === null) delete next[qid];
    else next[qid] = ok;
    setResults(next);
    if (Object.keys(next).length === questions.length) {
      setQuizScore(id, Object.values(next).filter(Boolean).length / questions.length);
    }
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`${id}-title`} className="text-xl font-bold">
          {title}
        </h2>
        <p className="text-sm text-muted" aria-live="polite">
          {answered === questions.length
            ? `You got ${correct} of ${questions.length}.`
            : `${answered} of ${questions.length} answered`}
        </p>
      </div>
      <ol className="mt-4 space-y-6">
        {questions.map((q, i) => (
          <li key={q.id}>
            <Question q={q} n={i + 1} onResult={(ok) => record(q.id, ok)} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Question({
  q,
  n,
  onResult,
}: {
  q: QuizQuestion;
  n: number;
  onResult: (ok: boolean | null) => void;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const name = useId();
  const isRight = q.options.every((o, i) => o.correct === picked.includes(i));

  return (
    <fieldset>
      <legend className="font-semibold">
        <span className="mr-1 text-muted">{n}.</span>
        {q.prompt}
        {q.multi && (
          <span className="ml-2 text-sm font-normal text-muted">(select all that apply)</span>
        )}
      </legend>
      <ul className="mt-3 space-y-2">
        {q.options.map((o, i) => {
          const chosen = picked.includes(i);
          const state = submitted ? (o.correct ? "right" : chosen ? "wrong" : "neutral") : "open";
          return (
            <li
              key={i}
              className={`rounded-lg border p-3 ${
                state === "right"
                  ? "border-fixed bg-fixed/10"
                  : state === "wrong"
                    ? "border-violation bg-violation/10"
                    : "border-border"
              }`}
            >
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type={q.multi ? "checkbox" : "radio"}
                  name={name}
                  checked={chosen}
                  disabled={submitted}
                  onChange={() =>
                    setPicked(
                      q.multi ? (chosen ? picked.filter((x) => x !== i) : [...picked, i]) : [i],
                    )
                  }
                  className="mt-1 h-4 w-4 accent-[var(--accent)]"
                />
                <span className="flex-1">{o.text}</span>
                {state === "right" && (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-fixed-text">
                    <CircleCheck className="h-4 w-4" aria-hidden />{" "}
                    {chosen ? "Correct" : "Correct answer"}
                  </span>
                )}
                {state === "wrong" && (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-violation-text">
                    <CircleX className="h-4 w-4" aria-hidden /> Not quite
                  </span>
                )}
              </label>
              {submitted && <p className="mt-2 pl-7 text-sm text-muted">{o.explanation}</p>}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex items-center gap-3">
        {!submitted ? (
          <Button
            variant="primary"
            disabled={picked.length === 0}
            onClick={() => {
              setSubmitted(true);
              onResult(isRight);
            }}
          >
            Check answer
          </Button>
        ) : (
          <>
            <p
              className={`font-semibold ${isRight ? "text-fixed-text" : "text-violation-text"}`}
              role="status"
            >
              {isRight ? "Right!" : "Not quite — read the explanations above."}
            </p>
            <Button
              variant="ghost"
              onClick={() => {
                setSubmitted(false);
                setPicked([]);
                onResult(null);
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden /> Try again
            </Button>
          </>
        )}
      </div>
    </fieldset>
  );
}
