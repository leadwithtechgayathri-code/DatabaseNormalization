import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Glossary" };

export default function Page() {
  return (
    <ComingSoon title="Glossary">
      Every term, in plain English and formally, arrives with the Module 0–4 lessons.
    </ComingSoon>
  );
}
