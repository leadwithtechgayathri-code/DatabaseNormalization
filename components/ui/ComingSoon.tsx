import Link from "next/link";

export function ComingSoon({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-4 max-w-[70ch] text-muted">{children}</p>
      <Link
        href="/"
        className="mt-8 inline-block font-medium text-accent-text underline underline-offset-4"
      >
        Back to home
      </Link>
    </div>
  );
}
