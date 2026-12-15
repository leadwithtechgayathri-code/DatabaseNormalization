import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Learn" };

export default function Page() {
  return (
    <ComingSoon title="Learn">The course map arrives with Modules 0–4 in Release 1.</ComingSoon>
  );
}
