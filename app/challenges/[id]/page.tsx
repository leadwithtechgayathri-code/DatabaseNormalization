import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChallengeView } from "@/components/challenges/ChallengeView";
import { challengeById, challenges } from "@/content/challenges/data";

// Every challenge is prerendered from generateStaticParams; the URL param only picks one.
export const instant = false;

type Params = { id: string };

export function generateStaticParams(): Params[] {
  return challenges.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const c = challengeById.get((await params).id);
  return c ? { title: `${c.title} · Challenges` } : {};
}

export default async function ChallengePage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const c = challengeById.get(id);
  if (!c) notFound();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="text-sm">
        <Link href="/challenges" className="underline underline-offset-2">
          Challenges
        </Link>
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{c.title}</h1>
      <div className="mt-6">
        <ChallengeView key={id} id={id} />
      </div>
    </div>
  );
}
