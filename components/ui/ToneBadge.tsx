import {
  ArrowRightLeft,
  CircleCheck,
  Info,
  KeyRound,
  Link2,
  Split,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@/engine/types";

/**
 * Semantic colours (CLAUDE.md §6.2). Colour is never the only signal:
 * every tone has an icon and a text label.
 */
export const toneMeta: Record<
  Tone,
  { label: string; icon: LucideIcon; text: string; bg: string; border: string; ring: string }
> = {
  key: {
    label: "PK",
    icon: KeyRound,
    text: "text-pk-text",
    bg: "bg-pk/10",
    border: "border-pk",
    ring: "ring-pk",
  },
  fk: {
    label: "FK",
    icon: Link2,
    text: "text-fk-text",
    bg: "bg-fk/10",
    border: "border-fk",
    ring: "ring-fk",
  },
  partial: {
    label: "Partial",
    icon: Split,
    text: "text-partial-text",
    bg: "bg-partial/10",
    border: "border-partial",
    ring: "ring-partial",
  },
  transitive: {
    label: "Transitive",
    icon: ArrowRightLeft,
    text: "text-transitive-text",
    bg: "bg-transitive/10",
    border: "border-transitive",
    ring: "ring-transitive",
  },
  violation: {
    label: "Violation",
    icon: TriangleAlert,
    text: "text-violation-text",
    bg: "bg-violation/10",
    border: "border-violation",
    ring: "ring-violation",
  },
  fixed: {
    label: "Fixed",
    icon: CircleCheck,
    text: "text-fixed-text",
    bg: "bg-fixed/10",
    border: "border-fixed",
    ring: "ring-fixed",
  },
  info: {
    label: "Step",
    icon: Info,
    text: "text-accent-text",
    bg: "bg-accent/10",
    border: "border-accent",
    ring: "ring-accent",
  },
};

export function ToneBadge({
  tone,
  label,
  className = "",
}: {
  tone: Tone;
  label?: string;
  className?: string;
}) {
  const m = toneMeta[tone];
  const Icon = m.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${m.text} ${m.bg} ${m.border} ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label ?? m.label}
    </span>
  );
}
