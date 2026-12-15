import { parseFDs } from "../parse";
import type { FD, Relation } from "../types";

/** Build FDs from text in tests; throws on a parse error. */
export function fds(text: string): FD[] {
  const r = parseFDs(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.fds;
}

export function rel(attrs: string, fdText: string, name = "R"): Relation {
  return { name, attrs: attrs.split(/[\s,]+/).filter(Boolean), fds: fds(fdText) };
}

/** Compare sets of keys regardless of order. */
export const keySet = (keys: string[][]) => keys.map((k) => [...k].sort().join(",")).sort();
