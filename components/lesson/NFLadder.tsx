import { CircleCheck, MapPin } from "lucide-react";

export const LADDER = ["1NF", "2NF", "3NF", "BCNF", "4NF", "5NF"] as const;
export type LadderLevel = (typeof LADDER)[number];

/**
 * The normal-form ladder with "You are here" (CLAUDE.md §7.12).
 * `reached` marks levels a table satisfies (e.g. from checkNF); `current` is the lesson's level.
 */
export function NFLadder({
  current,
  reached,
}: {
  current?: LadderLevel;
  reached?: LadderLevel | "UNF";
}) {
  const reachedIdx = reached && reached !== "UNF" ? LADDER.indexOf(reached) : -1;
  return (
    <nav aria-label="Normal form ladder">
      <ol className="flex flex-wrap items-end gap-2">
        {LADDER.map((lvl, i) => {
          const here = lvl === current;
          const ok = i <= reachedIdx;
          return (
            <li
              key={lvl}
              className="flex flex-col items-center gap-1"
              aria-current={here ? "step" : undefined}
            >
              <span
                className={`flex h-5 items-center gap-1 text-xs font-semibold text-accent-text ${here ? "" : "invisible"}`}
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden /> You are here
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md border-2 px-3 font-mono text-sm font-bold ${
                  here
                    ? "border-accent bg-accent text-on-accent"
                    : ok
                      ? "border-fixed bg-fixed/10 text-fixed-text"
                      : "border-border-strong text-muted"
                }`}
                style={{ paddingTop: 6 + i * 2, paddingBottom: 6 + i * 2 }}
              >
                {ok && <CircleCheck className="h-3.5 w-3.5" aria-hidden />}
                {lvl}
                {ok && <span className="sr-only"> (satisfied)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
