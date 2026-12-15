import Link from "next/link";
import { site } from "@/config/site";

export default function Home() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
      <p className="font-medium text-accent-text">{site.tagline}</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
        Help QuantixKart fix its messy database.
      </h1>
      <p className="mt-6 max-w-[70ch] text-lg text-muted">
        QuantixKart is a small online store that keeps every order in one big spreadsheet. Prices
        disagree, customers vanish, and new products can&apos;t be added. You&apos;ll start from
        &ldquo;what is a table?&rdquo; and finish able to normalize any design — step by step, with
        every step explained.
      </p>
      <Link
        href="/learn"
        className="mt-10 inline-flex items-center rounded-lg bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90"
      >
        Start from zero
      </Link>
    </section>
  );
}
