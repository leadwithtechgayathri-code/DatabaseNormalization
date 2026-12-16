import type { Metadata } from "next";
import { Playground } from "@/components/playground/Playground";

export const metadata: Metadata = { title: "Playground" };

export default function Page() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Playground</h1>
      <p className="mt-3 max-w-[70ch] text-lg text-muted">
        Try every tool on any table: start from one of the course&apos;s tables or type your own
        columns and rules. Nothing is saved or sent anywhere.
      </p>
      <div className="mt-8">
        <Playground />
      </div>
    </div>
  );
}
