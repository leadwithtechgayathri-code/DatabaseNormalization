import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Playground" };

export default function Page() {
  return (
    <ComingSoon title="Playground">
      The free sandbox (closure, keys, NF detector, decomposition) arrives in Release 2.
    </ComingSoon>
  );
}
