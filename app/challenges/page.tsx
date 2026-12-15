import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Challenges" };

export default function Page() {
  return (
    <ComingSoon title="Challenges">40+ graded QuantixKart problems arrive in Release 3.</ComingSoon>
  );
}
