import {
  EngineValidationError,
  type Attr,
  type FD,
  type JoinDependency,
  type MVD,
  type Relation,
  type Step,
} from "./types";

/** Format a set of attributes the way lessons write it: {A, B}. */
export const fmtSet = (attrs: Iterable<Attr>) => `{${[...attrs].join(", ")}}`;

/** Format a list of attributes without braces: A, B. */
export const fmtList = (attrs: Iterable<Attr>) => [...attrs].join(", ");

/** Format an FD the way lessons write it: A, B → C. */
export const fmtFD = (fd: FD) => `${fmtList(fd.lhs)} → ${fmtList(fd.rhs)}`;

/** Multivalued dependency, written X →→ Y. */
export const fmtMVD = (mvd: MVD) => `${fmtList(mvd.lhs)} →→ ${fmtList(mvd.rhs)}`;

/** Join dependency, written *(A, B; B, C). */
export const fmtJD = (jd: JoinDependency) => `*(${jd.parts.map(fmtList).join("; ")})`;

/** Format a table's schema the way lessons write it: Orders(OrderID, OrderDate). */
export const fmtSchema = (name: string, attrs: Iterable<Attr>) => `${name}(${fmtList(attrs)})`;

/** Stable id for an FD: its explicit id, else its text. */
export const fdId = (fd: FD) => fd.id ?? fmtFD(fd);

export const isSubset = (a: Iterable<Attr>, b: Set<Attr>) => {
  for (const x of a) if (!b.has(x)) return false;
  return true;
};

export const setEq = (a: Set<Attr>, b: Set<Attr>) => a.size === b.size && isSubset(a, b);

/** Sort attributes into the relation's column order (stable, readable output). */
export const inOrder = (attrs: Iterable<Attr>, order: Attr[]) => {
  const s = new Set(attrs);
  const known = order.filter((a) => s.has(a));
  const extra = [...s].filter((a) => !order.includes(a)).sort();
  return [...known, ...extra];
};

/** Make step ids unique within one trace. */
export function stepper(prefix: string) {
  let n = 0;
  const steps: Step[] = [];
  const push = (s: Omit<Step, "id">) => {
    const step = { id: `${prefix}-${++n}`, ...s };
    steps.push(step);
    return step;
  };
  return { steps, push };
}

/** Throw if any FD mentions an attribute the relation doesn't have, or has an empty side. */
export function validateRelation(rel: Relation): void {
  if (rel.attrs.length === 0) throw new EngineValidationError(`${rel.name} has no attributes.`);
  const seen = new Set<Attr>();
  for (const a of rel.attrs) {
    if (seen.has(a))
      throw new EngineValidationError(`${rel.name} lists the attribute "${a}" twice.`);
    seen.add(a);
  }
  for (const fd of rel.fds) {
    if (fd.lhs.length === 0 || fd.rhs.length === 0)
      throw new EngineValidationError(
        `The dependency "${fmtFD(fd)}" needs attributes on both sides of the arrow.`,
      );
    for (const a of [...fd.lhs, ...fd.rhs])
      if (!seen.has(a))
        throw new EngineValidationError(
          `The dependency "${fmtFD(fd)}" uses "${a}", which is not a column of ${rel.name}.`,
        );
  }
  for (const mvd of rel.mvds ?? []) {
    if (mvd.lhs.length === 0 || mvd.rhs.length === 0)
      throw new EngineValidationError(
        `The multivalued dependency "${fmtMVD(mvd)}" needs attributes on both sides of the arrow.`,
      );
    for (const a of [...mvd.lhs, ...mvd.rhs])
      if (!seen.has(a))
        throw new EngineValidationError(
          `The multivalued dependency "${fmtMVD(mvd)}" uses "${a}", which is not a column of ${rel.name}.`,
        );
  }
  for (const jd of rel.jds ?? []) {
    for (const a of jd.parts.flat())
      if (!seen.has(a))
        throw new EngineValidationError(
          `The join dependency "${fmtJD(jd)}" uses "${a}", which is not a column of ${rel.name}.`,
        );
    const covered = new Set(jd.parts.flat());
    const missing = rel.attrs.filter((a) => !covered.has(a));
    if (missing.length)
      throw new EngineValidationError(
        `The join dependency "${fmtJD(jd)}" must cover every column of ${rel.name}; it misses ${fmtList(missing)}.`,
      );
  }
}
