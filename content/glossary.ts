import data from "./glossary.json";

export interface GlossaryEntry {
  id: string;
  term: string;
  plain: string;
  formal: string;
  lesson: string;
}

export const glossary: GlossaryEntry[] = data;
export const glossaryById = new Map(glossary.map((g) => [g.id, g]));
