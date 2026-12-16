/**
 * Normalizing a wide table all the way (Module 12 capstone): 3NF synthesis first, then
 * BCNF/4NF table by table. Synthesis builds small tables straight from the minimal cover,
 * so no rules ever have to be projected onto the wide original (projectFDs is capped);
 * the later splits only look at those small tables.
 */
import {
  buildRelation,
  finish,
  snap,
  synthesisTables,
  type Decomposition,
  type DraftTable,
  type NamingOptions,
} from "./decompose";
import { split4NF } from "./mvd";
import type { Relation, Step, Traced } from "./types";
import { stepper, validateRelation } from "./util";

/** Drops every table whose columns all appear in another table, with a step for each. */
export function dropContainedTables(
  tables: DraftTable[],
  push: (s: Omit<Step, "id">) => Step,
): DraftTable[] {
  let out = [...tables];
  for (const t of tables) {
    const bigger = out.find(
      (o) =>
        o !== t &&
        t.attrs.every((a) => o.attrs.includes(a)) &&
        (o.attrs.length > t.attrs.length || out.indexOf(o) < out.indexOf(t)),
    );
    if (!bigger || !out.includes(t)) continue;
    out = out.filter((o) => o !== t);
    push({
      kind: "merge",
      title: `Drop ${t.name}`,
      reason: `Every column of ${t.name} is already in ${bigger.name}, so ${t.name} adds nothing.`,
      highlight: { relations: [t.name, bigger.name], tone: "info" },
      snapshot: snap(out),
    });
  }
  return out;
}

/**
 * 3NF synthesis, then split any table that still breaks BCNF or 4NF (using the declared
 * MVDs restricted to that table), then drop tables contained in others. Lossless; reports
 * any rule a BCNF split loses.
 */
export function normalizeSchema(
  rel: Relation,
  opts: NamingOptions & { keyName?: string } = {},
): Traced<Decomposition> {
  validateRelation(rel);
  const { steps, push } = stepper("normalize");
  const taken = new Set<string>();

  push({
    kind: "info",
    title: "Stage 1: build 3NF tables from the rules",
    reason:
      "3NF synthesis makes one small table per group of rules, so we never have to reason about all the columns at once.",
    highlight: { relations: [rel.name], tone: "info" },
    snapshot: snap([{ name: rel.name, attrs: rel.attrs, pk: [] }]),
  });
  const third = synthesisTables(rel, opts, push, taken);

  push({
    kind: "info",
    title: "Stage 2: check each table for BCNF and 4NF",
    reason:
      "Each new table is small, so we check it on its own: does any rule, or any independent list (X →→ Y), start from something that is not a key of that table?",
    highlight: { relations: third.map((t) => t.name), tone: "info" },
    snapshot: snap(third),
  });
  const split = split4NF(rel, third, opts, push, taken);
  if (split.length === third.length)
    push({
      kind: "info",
      title: "Every table is already in BCNF and 4NF",
      reason: "No rule or list inside any table starts from a non-key, so nothing more to split.",
      highlight: { relations: split.map((t) => t.name), tone: "fixed" },
      snapshot: snap(split),
    });

  const tables = dropContainedTables(split, push);
  const relations = tables.map((t) => buildRelation(rel, t.name, t.attrs, t.pk));
  return { result: finish(rel, relations, push), steps };
}
