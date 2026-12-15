import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { course, lessonById, lessonHref, neighbours } from "@/content/course";
import { LessonShell } from "@/components/lesson/LessonShell";

// Every lesson is prerendered from generateStaticParams; the URL params are only read
// to pick which one, so the navigation-instant check is not needed here.
export const instant = false;

type Params = { module: string; lesson: string };

function find(p: Params) {
  const id = `${p.module}.${p.lesson}`;
  const lesson = lessonById.get(id);
  const mod = course.find((m) => String(m.n) === p.module);
  if (!lesson || !mod?.available) return null;
  return { lesson, mod };
}

export function generateStaticParams(): Params[] {
  return course
    .filter((m) => m.available)
    .flatMap((m) => m.lessons.map((l) => ({ module: String(l.module), lesson: String(l.lesson) })));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const f = find(await params);
  return f ? { title: `${f.lesson.id} ${f.lesson.title}` } : {};
}

export default async function LessonPage({ params }: { params: Promise<Params> }) {
  const p = await params;
  const f = find(p);
  if (!f) notFound();
  const { lesson, mod } = f;
  const { default: Content } = await import(`@/content/lessons/${p.module}/${p.lesson}.mdx`);
  const { prev, next } = neighbours(lesson.id);
  const needs = lesson.needs.map((id) => {
    const l = lessonById.get(id)!;
    return { href: lessonHref(l), label: `${l.id} ${l.title}` };
  });

  return (
    <Content
      components={{
        wrapper: ({ children }: { children: ReactNode }) => (
          <LessonShell
            id={lesson.id}
            module={mod.n}
            moduleTitle={`Module ${mod.n} · ${mod.title}`}
            title={`${lesson.id} ${lesson.title}`}
            needs={needs}
            prev={prev && { href: lessonHref(prev), label: `${prev.id} ${prev.title}` }}
            next={next && { href: lessonHref(next), label: `${next.id} ${next.title}` }}
          >
            {children}
          </LessonShell>
        ),
      }}
    />
  );
}
