import type { FD, MVD } from "./types";

export interface ParseError {
  message: string;
  /** 0-based character offset into the input where the problem is. */
  position: number;
}

export type ParseResult = { ok: true; fds: FD[] } | { ok: false; error: ParseError };

const ARROW = /->|→|⟶/;

/**
 * Parse dependency text such as `"A,B -> C; C -> D"`.
 * - Dependencies are separated by `;` or new lines.
 * - Arrows: `->`, `→`.
 * - Attributes on each side are separated by commas and/or spaces.
 */
export function parseFDs(text: string): ParseResult {
  const fds: FD[] = [];
  const re = /[^;\n]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const chunk = m[0];
    const start = m.index;
    if (chunk.trim() === "") continue;

    const parts = chunk.split(ARROW);
    if (parts.length === 1) {
      return err(
        `Missing an arrow in "${chunk.trim()}". Write it like A, B -> C.`,
        start + lead(chunk),
      );
    }
    if (parts.length > 2) {
      const second = chunk.search(ARROW) + (chunk.match(ARROW)?.[0].length ?? 0);
      const rest = chunk.slice(second).search(ARROW);
      return err(
        `"${chunk.trim()}" has more than one arrow. Put each dependency on its own line or separate them with ";".`,
        start + second + rest,
      );
    }
    const arrowAt = chunk.search(ARROW);
    const lhs = splitAttrs(parts[0]);
    const rhs = splitAttrs(parts[1]);
    if (lhs.length === 0)
      return err(`Nothing on the left of the arrow in "${chunk.trim()}".`, start + arrowAt);
    if (rhs.length === 0)
      return err(`Nothing on the right of the arrow in "${chunk.trim()}".`, start + chunk.length);

    const bad = [...lhs, ...rhs].find((a) => !/^[\p{L}_][\p{L}\p{N}_]*$/u.test(a));
    if (bad !== undefined) {
      return err(
        `"${bad}" is not a valid attribute name. Use letters, digits and _ (starting with a letter).`,
        start + chunk.indexOf(bad),
      );
    }
    fds.push({ lhs: dedupe(lhs), rhs: dedupe(rhs) });
  }
  return { ok: true, fds };
}

/** Parse an attribute list such as `"A, B C"`. */
export function parseAttrs(text: string): string[] {
  return dedupe(splitAttrs(text));
}

const splitAttrs = (s: string) => s.split(/[\s,]+/).filter(Boolean);
const dedupe = (xs: string[]) => [...new Set(xs)];
const lead = (s: string) => s.length - s.trimStart().length;
const err = (message: string, position: number): ParseResult => ({
  ok: false,
  error: { message, position },
});

export type MVDParseResult = { ok: true; mvds: MVD[] } | { ok: false; error: ParseError };

const MVD_ARROW = /->>|→→|↠/;

/**
 * Parse multivalued dependencies such as `"ProductID ->> Color; ProductID ->> Size"`.
 * Arrows: `->>`, `→→`, `↠`. Same separators and errors as parseFDs.
 */
export function parseMVDs(text: string): MVDParseResult {
  const re = /[^;\n]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const chunk = m[0];
    if (chunk.trim() === "") continue;
    if (!MVD_ARROW.test(chunk)) {
      return {
        ok: false,
        error: {
          message: `"${chunk.trim()}" needs a double arrow. Write a multivalued dependency like ProductID ->> Color.`,
          position: m.index + lead(chunk),
        },
      };
    }
  }
  // Swap each double arrow for a single one of the same length, so error positions still line up.
  const single = text.replace(/->>/g, "-> ").replace(/→→/g, "->").replace(/↠/g, "→");
  const r = parseFDs(single);
  return r.ok ? { ok: true, mvds: r.fds } : r;
}
