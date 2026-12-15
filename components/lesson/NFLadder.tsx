import { CircleCheck, CircleDashed, MapPin, TriangleAlert } from "lucide-react";

export const LADDER = ["1NF", "2NF", "3NF", "BCNF", "4NF", "5NF"] as const;
export type LadderLevel = (typeof LADDER)[number];
export type LevelStatus = "met" | "not-met" | "unchecked";

const statusText: Record<LevelStatus, string> = {
  met: "satisfied",
  "not-met": "not satisfied",
  unchecked: "not checked",
};

/**
 * The normal-form ladder with "You are here" (CLAUDE.md §7.12).
 * - `current`: the level this lesson teaches ("You are here").
 * - `reached`: marks every level up to it as satisfied (e.g. from checkNF).
 * - `status`: per-level status, overriding `reached` (the NF detector uses this to show
 *   levels that fail and levels it can't check yet).
 * Status is shown with an icon and screen-reader text, never by colour alone.
 */
export function NFLadder({
  current,
  reached,
  status,
  label = "Normal form ladder",
}: {
  current?: LadderLevel;
  reached?: LadderLevel | "UNF";
  status?: Partial<Record<LadderLevel, LevelStatus>>;
  label?: string;
}) {
  const reachedIdx = reached && reached !== "UNF" ? LADDER.indexOf(reached) : -1;
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-end gap-2">
        {LADDER.map((lvl, i) => {
          const here = lvl === current;
          const st: LevelStatus | undefined =
            status?.[lvl] ?? (i <= reachedIdx ? "met" : undefined);
          const Icon =
            st === "met"
              ? CircleCheck
              : st === "not-met"
                ? TriangleAlert
                : st === "unchecked"
                  ? CircleDashed
                  : null;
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
                    : st === "met"
                      ? "border-fixed bg-fixed/10 text-fixed-text"
                      : st === "not-met"
                        ? "border-violation bg-violation/10 text-violation-text"
                        : st === "unchecked"
                          ? "border-dashed border-border-strong text-muted"
                          : "border-border-strong text-muted"
                }`}
                style={{ paddingTop: 6 + i * 2, paddingBottom: 6 + i * 2 }}
              >
                {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
                {lvl}
                {st && <span className="sr-only"> ({statusText[st]})</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
