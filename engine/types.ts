/**
 * Core engine types (CLAUDE.md §5.1). The engine is pure TypeScript: no React,
 * no DOM. Every algorithm returns its result plus a step trace that the UI replays.
 */
export type Attr = string;

export interface FD {
  lhs: Attr[];
  rhs: Attr[];
  id?: string;
}

export interface MVD {
  lhs: Attr[];
  rhs: Attr[];
  id?: string;
}

/**
 * Join dependency *(R1, …, Rn): the table always equals the join of its projections
 * onto these column sets (CLAUDE.md §8.7, 5NF).
 */
export interface JoinDependency {
  parts: Attr[][];
  id?: string;
}

export type Cell = string | number | null;
export type Row = Record<Attr, Cell>;

export interface Relation {
  name: string;
  attrs: Attr[];
  fds: FD[];
  mvds?: MVD[];
  jds?: JoinDependency[];
  rows?: Row[];
}

export type StepKind =
  | "info"
  | "apply-fd"
  | "add-attr"
  | "no-change"
  | "found-key"
  | "violation"
  | "split"
  | "create-relation"
  | "merge"
  | "chase-equate"
  | "chase-done"
  | "anomaly";

export type Tone = "key" | "fk" | "partial" | "transitive" | "violation" | "fixed" | "info";

export interface Step {
  id: string;
  kind: StepKind;
  /** Short, e.g. "Apply B → C". */
  title: string;
  /** Plain-English explanation shown to the learner. */
  reason: string;
  highlight?: {
    attrs?: Attr[];
    fds?: string[];
    rows?: number[];
    relations?: string[];
    tone?: Tone;
  };
  /** State after this step (e.g. the current closure set). */
  snapshot?: unknown;
}

export interface Traced<T> {
  result: T;
  steps: Step[];
}

/** Thrown when input refers to things that don't exist (e.g. an FD attribute not in the relation). */
export class EngineValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineValidationError";
  }
}
