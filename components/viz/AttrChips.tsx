import type { Attr, Tone } from "@/engine/types";
import { toneMeta } from "@/components/ui/ToneBadge";

/** A row of attribute chips with optional per-attribute tone (icon + colour). */
export function AttrChips({
  attrs,
  tones = {},
  label,
}: {
  attrs: Attr[];
  tones?: Partial<Record<Attr, Tone>>;
  label?: string;
}) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label={label}>
      {attrs.map((a) => {
        const t = tones[a];
        const m = t ? toneMeta[t] : null;
        const Icon = m?.icon;
        return (
          <li
            key={a}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
              m ? `${m.border} ${m.bg} ${m.text}` : "border-border-strong"
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
            {a}
            {m && <span className="sr-only"> ({m.label})</span>}
          </li>
        );
      })}
    </ul>
  );
}
