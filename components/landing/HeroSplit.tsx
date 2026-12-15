"use client";

import { useEffect, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { KeyRound, Link2, Pause, Play } from "lucide-react";
import { orders1NF, ordersFinalSchema } from "@/datasets/store/orders";
import { useReducedMotion } from "@/components/layout/useHtmlPrefs";

/**
 * Landing-page loop: the 1NF orders sheet's columns slide into the four clean tables.
 * The table list comes from the dataset, not hard-coded. Pausable (WCAG 2.2.2);
 * with reduce motion it does not loop and swaps without movement.
 */
const tables = ordersFinalSchema;
const sheet = orders1NF.attrs;

/** Which table each sheet column "belongs" to (first table where it is not a foreign key). */
function home(attr: string) {
  return (
    tables.find(
      (t) =>
        (t.attrs as readonly string[]).includes(attr) &&
        !t.fks.some((f) => (f.attrs as readonly string[]).includes(attr)),
    )?.name ?? tables[0].name
  );
}

const tint: Record<string, string> = {
  Customers: "border-l-fk",
  Orders: "border-l-accent",
  Products: "border-l-pk",
  OrderItems: "border-l-fixed",
};

function Chip({
  attr,
  id,
  pk,
  fk,
  table,
}: {
  attr: string;
  id: string;
  pk?: boolean;
  fk?: boolean;
  table: string;
}) {
  return (
    <motion.li
      layoutId={id}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className={`flex items-center gap-1.5 rounded border border-border border-l-4 bg-surface px-2 py-1 font-mono text-xs ${tint[table]}`}
    >
      {pk && <KeyRound className="h-3 w-3 shrink-0 text-pk-text" aria-label="PK" />}
      {fk && <Link2 className="h-3 w-3 shrink-0 text-fk-text" aria-label="FK" />}
      <span className="truncate">{attr}</span>
    </motion.li>
  );
}

export function HeroSplit() {
  const reduce = useReducedMotion();
  const [split, setSplit] = useState(false);
  const [paused, setPaused] = useState(false);
  const looping = !paused && reduce === false;

  useEffect(() => {
    if (!looping) return;
    const t = setInterval(() => setSplit((s) => !s), 3200);
    return () => clearInterval(t);
  }, [looping]);

  return (
    <figure className="rounded-2xl border border-border bg-surface-2 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <figcaption className="text-sm font-medium" aria-live={reduce ? "polite" : "off"}>
          {split
            ? "After: four clean tables, each fact stored once"
            : "Before: one big orders sheet"}
        </figcaption>
        <div className="flex gap-1.5">
          {reduce ? (
            <button
              type="button"
              onClick={() => setSplit((s) => !s)}
              className="rounded-md border border-border bg-surface px-2.5 py-1 text-sm hover:border-accent"
            >
              {split ? "Show before" : "Show after"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Play animation" : "Pause animation"}
              className="rounded-md border border-border bg-surface p-1.5 hover:border-accent"
            >
              {paused ? (
                <Play className="h-4 w-4" aria-hidden />
              ) : (
                <Pause className="h-4 w-4" aria-hidden />
              )}
            </button>
          )}
        </div>
      </div>

      <LayoutGroup>
        <div className="mt-4 min-h-[300px]" aria-hidden>
          {!split ? (
            <motion.div layout className="rounded-lg border border-border bg-surface p-3">
              <p className="mb-2 font-semibold">OrdersSheet</p>
              <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {sheet.map((a) => (
                  <Chip
                    key={a}
                    attr={a}
                    id={`${home(a)}-${a}`}
                    table={home(a)}
                    pk={a === "OrderID" || a === "ProductID"}
                  />
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted">12 rows · names, cities and prices repeated</p>
            </motion.div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {tables.map((t) => (
                <div key={t.name} className="rounded-lg border border-border bg-surface p-3">
                  <p className="mb-2 text-sm font-semibold">{t.name}</p>
                  <ul className="space-y-1.5">
                    {t.attrs.map((a) => {
                      const fk = t.fks.some((f) => (f.attrs as readonly string[]).includes(a));
                      return (
                        <Chip
                          key={a}
                          attr={a}
                          id={fk ? `${t.name}-fk-${a}` : `${t.name}-${a}`}
                          table={t.name}
                          pk={(t.pk as readonly string[]).includes(a)}
                          fk={fk}
                        />
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </LayoutGroup>
      <p className="sr-only">
        The orders sheet with columns {sheet.join(", ")} splits into{" "}
        {tables.map((t) => `${t.name} (${t.attrs.join(", ")})`).join("; ")}.
      </p>
    </figure>
  );
}
