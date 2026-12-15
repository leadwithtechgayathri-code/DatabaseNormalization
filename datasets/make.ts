import { parseFDs } from "@/engine/parse";
import type { Relation, Row } from "@/engine/types";

/** Build a relation from readable FD text; throws on typos so datasets fail fast. */
export function relation(name: string, attrs: string[], fdText: string, rows?: Row[]): Relation {
  const r = parseFDs(fdText);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return { name, attrs, fds: r.fds, rows };
}
