import type { Metadata } from "next";
import { ChallengeList } from "@/components/challenges/ChallengeList";

export const metadata: Metadata = { title: "Challenges" };

export default function Page() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Challenges</h1>
      <p className="mt-3 max-w-[70ch] text-lg text-muted">
        Graded problems on QuantixKart&apos;s data, plus a few from elsewhere. Each answer is
        checked by the same engine that drives the lessons, and every challenge has a worked
        solution you can step through. Your results stay in this browser.
      </p>
      <div className="mt-8">
        <ChallengeList />
      </div>
    </div>
  );
}
