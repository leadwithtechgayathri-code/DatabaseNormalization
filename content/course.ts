/**
 * The course map (CLAUDE.md §9). Lesson URLs are /learn/<module>/<lesson>,
 * content lives in content/lessons/<module>/<lesson>.mdx.
 */
export interface LessonMeta {
  /** "0.3" */
  id: string;
  module: number;
  lesson: number;
  title: string;
  minutes: number;
  /** Earlier lessons this one relies on (ids). */
  needs: string[];
}

export interface ModuleMeta {
  n: number;
  title: string;
  blurb: string;
  /** Lessons are written and live. */
  available: boolean;
  lessons: LessonMeta[];
}

type Raw = [title: string, minutes: number, needs?: string[]];

function mod(
  n: number,
  title: string,
  blurb: string,
  available: boolean,
  lessons: Raw[],
): ModuleMeta {
  return {
    n,
    title,
    blurb,
    available,
    lessons: lessons.map(([t, minutes, needs = []], i) => ({
      id: `${n}.${i + 1}`,
      module: n,
      lesson: i + 1,
      title: t,
      minutes,
      needs,
    })),
  };
}

export const course: ModuleMeta[] = [
  mod(
    0,
    "Why normalization?",
    "Meet QuantixKart's messy orders sheet and the three ways it goes wrong.",
    true,
    [
      ["Tables, rows and columns", 8],
      ["One big table: the orders sheet", 10, ["0.1"]],
      ["Insertion anomaly", 8, ["0.2"]],
      ["Update anomaly", 8, ["0.2"]],
      ["Deletion anomaly", 8, ["0.2"]],
      ["What normalization is", 8, ["0.3", "0.4", "0.5"]],
    ],
  ),
  mod(1, "Foundations", "The precise words for tables, values and keys.", true, [
    ["Relations, tuples and attributes", 10, ["0.1"]],
    ["Atomic values", 8, ["1.1"]],
    ["Keys: superkey to primary key", 12, ["1.1"]],
    ["Composite keys and prime attributes", 10, ["1.3"]],
    ["Foreign keys and referential integrity", 10, ["1.3"]],
  ]),
  mod(2, "Functional dependencies", "The rules that decide what belongs together.", true, [
    ["What a functional dependency is", 10, ["1.3"]],
    ["Business rules vs data", 10, ["2.1"]],
    ["Trivial and non-trivial FDs", 8, ["2.1"]],
    ["Full functional dependency", 8, ["2.1", "1.4"]],
    ["Partial dependency", 10, ["2.4"]],
    ["Transitive dependency", 10, ["2.4"]],
    ["Drawing dependency diagrams", 10, ["2.5", "2.6"]],
  ]),
  mod(3, "Reasoning with FDs", "Derive new dependencies and compute closures.", true, [
    ["Armstrong's axioms", 10, ["2.1"]],
    ["Union, decomposition, pseudo-transitivity", 10, ["3.1"]],
    ["Attribute closure", 12, ["3.1"]],
    ["Using closure", 10, ["3.3", "1.3"]],
    ["Minimal cover", 15, ["3.4"]],
  ]),
  mod(4, "Finding candidate keys", "Find every key of any table, quickly.", true, [
    ["Using closure to find keys", 10, ["3.4"]],
    ["The must / never / maybe shortcut", 10, ["4.1"]],
    ["Tables with several candidate keys", 12, ["4.2"]],
  ]),
  mod(5, "First Normal Form (1NF)", "One value per cell, no repeating groups.", true, [
    ["The 1NF rule", 10, ["1.2", "1.3"]],
    ["Fixing lists and Phone1/Phone2", 12, ["5.1", "1.5"]],
    ["The orders sheet in 1NF", 10, ["5.2", "0.6"]],
  ]),
  mod(6, "Second Normal Form (2NF)", "Remove partial dependencies.", true, [
    ["The 2NF rule", 10, ["5.3", "2.5"]],
    ["Why 2NF needs a composite key", 8, ["6.1", "1.4"]],
    ["Splitting the orders sheet", 15, ["6.2", "1.5"]],
  ]),
  mod(7, "Third Normal Form (3NF)", "Remove transitive dependencies.", true, [
    ["The 3NF rule", 10, ["6.3", "2.6"]],
    ["Adding the Customers table", 12, ["7.1"]],
    ["3NF synthesis", 15, ["7.2", "3.5"]],
  ]),
  mod(8, "Boyce–Codd Normal Form", "Every determinant is a key.", true, [
    ["The BCNF rule", 10, ["7.1"]],
    ["3NF vs BCNF", 12, ["8.1", "4.3"]],
    ["BCNF decomposition and its trade-off", 15, ["8.2"]],
  ]),
  mod(9, "Good decompositions", "Lossless joins and preserved dependencies.", true, [
    ["Lossy vs lossless", 12, ["7.2", "1.5"]],
    ["The lossless-join test", 15, ["9.1", "3.3"]],
    ["Dependency preservation", 12, ["9.2", "8.3"]],
  ]),
  mod(10, "Beyond BCNF", "Multivalued and join dependencies.", true, [
    ["Multivalued dependencies", 12, ["8.1", "2.1"]],
    ["Fourth Normal Form", 12, ["10.1", "9.2"]],
    ["Join dependencies and 5NF", 15, ["10.2", "9.1"]],
    ["6NF and DKNF (awareness)", 6, ["10.3"]],
  ]),
  mod(11, "Normalization in industry", "When to normalize, when to denormalize.", true, [
    ["OLTP vs read-heavy", 10, ["9.3", "0.6"]],
    ["Denormalization techniques", 12, ["11.1", "0.4"]],
    ["Star schema basics", 12, ["11.2"]],
    ["Performance trade-offs", 10, ["11.1", "1.5"]],
    ["A schema design checklist", 8, ["11.4", "9.3"]],
  ]),
  mod(12, "Capstone", "Normalize the whole QuantixKart store.", true, [
    ["The full store", 45, ["11.5", "10.2", "7.3"]],
    ["Self-review and completion", 10, ["12.1"]],
  ]),
];

export const allLessons = course.flatMap((m) => m.lessons);
export const lessonById = new Map(allLessons.map((l) => [l.id, l]));
export const lessonHref = (l: Pick<LessonMeta, "module" | "lesson">) =>
  `/learn/${l.module}/${l.lesson}`;

/** Previous/next lessons across module boundaries (only available modules). */
export function neighbours(id: string) {
  const live = course.filter((m) => m.available).flatMap((m) => m.lessons);
  const i = live.findIndex((l) => l.id === id);
  return {
    prev: i > 0 ? live[i - 1] : undefined,
    next: i >= 0 && i < live.length - 1 ? live[i + 1] : undefined,
  };
}
