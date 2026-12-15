"use client";

import { ScrollX } from "@/components/ui/ScrollX";
import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import type { Attr, Cell, Row, Tone } from "@/engine/types";
import { toneMeta, ToneBadge } from "@/components/ui/ToneBadge";

export interface AnimatedTableProps {
  attrs: Attr[];
  rows: Row[];
  caption?: ReactNode;
  /** Name of the scroll region for screen readers (default: the caption, if it is text). */
  label?: string;
  /** Primary-key attributes (header shows a PK badge). */
  pk?: Attr[];
  /** Foreign-key attributes (header shows an FK badge). */
  fks?: Attr[];
  /** Tone for whole columns. */
  attrTones?: Partial<Record<Attr, Tone>>;
  /** Tone for whole rows (by row index). */
  rowTones?: Partial<Record<number, Tone>>;
  /** Tone for single cells, keyed "rowIndex:attr". */
  cellTones?: Partial<Record<string, Tone>>;
  /** Stable key per row so rows animate when added/removed. Defaults to the index. */
  rowKey?: (row: Row, index: number) => string;
  /** Prefix for shared layout ids so columns can animate between tables. */
  layoutPrefix?: string;
  /** With layoutPrefix: only these columns get a shared layout id (default: all). */
  layoutAttrs?: Attr[];
  /** Custom cell renderer (e.g. an editable input). Return undefined to use the default. */
  renderCell?: (row: Row, attr: Attr, index: number) => ReactNode | undefined;
  /** Text read before the table by screen readers, e.g. "12 rows". */
  summary?: string;
  /**
   * Slide remaining rows into place when rows are added/removed. Off by default:
   * when content above the table changes, layout animation would make rows slide
   * from their old position.
   */
  animateLayout?: boolean;
}

const show = (v: Cell | undefined) =>
  v === null || v === undefined || v === "" ? (
    <span className="text-muted italic">empty</span>
  ) : (
    String(v)
  );

/**
 * A relation drawn as a table (CLAUDE.md §7.2): PK/FK badges in the header,
 * tone highlights on columns/rows/cells (always with an icon + label), and
 * animated rows. Scrolls horizontally on small screens.
 */
export function AnimatedTable({
  attrs,
  rows,
  caption,
  label,
  pk = [],
  fks = [],
  attrTones = {},
  rowTones,
  cellTones = {},
  rowKey = (_r, i) => String(i),
  layoutPrefix,
  layoutAttrs,
  renderCell,
  summary,
  animateLayout = false,
}: AnimatedTableProps) {
  // Show the status column whenever row tones are in use, so the layout never jumps.
  const hasRowTones = rowTones !== undefined;

  return (
    <ScrollX
      label={label ?? (typeof caption === "string" ? `Table: ${caption}` : "Table")}
      className="w-full rounded-lg border border-border bg-surface"
    >
      <table className="w-full min-w-max border-collapse text-sm">
        {caption && (
          <caption className="px-3 py-2 text-left font-semibold text-text">
            {caption}
            {summary && <span className="sr-only">. {summary}</span>}
          </caption>
        )}
        <thead>
          <tr className="bg-surface-2">
            {hasRowTones && (
              <th scope="col" className="w-8 px-2">
                <span className="sr-only">Status</span>
              </th>
            )}
            {attrs.map((a) => {
              const tone = attrTones[a];
              return (
                <motion.th
                  key={a}
                  layoutId={
                    layoutPrefix && (!layoutAttrs || layoutAttrs.includes(a))
                      ? `${layoutPrefix}-col-${a}`
                      : undefined
                  }
                  layout={layoutPrefix ? "position" : undefined}
                  scope="col"
                  className={`border-b border-border px-3 py-2 text-left align-bottom font-mono text-xs font-semibold whitespace-nowrap ${
                    tone ? `${toneMeta[tone].bg} ${toneMeta[tone].text}` : "text-text"
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap gap-1">
                      {pk.includes(a) && <ToneBadge tone="key" />}
                      {fks.includes(a) && <ToneBadge tone="fk" />}
                      {tone && tone !== "key" && tone !== "fk" && <ToneBadge tone={tone} />}
                    </div>
                    <span>{a}</span>
                  </div>
                </motion.th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>
            {rows.map((row, i) => {
              const rt = rowTones?.[i];
              return (
                <motion.tr
                  key={rowKey(row, i)}
                  layout={animateLayout ? "position" : false}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 24 }}
                  className={`border-b border-border last:border-b-0 ${rt ? toneMeta[rt].bg : ""}`}
                >
                  {hasRowTones && (
                    <td className="px-2 text-center">{rt && <RowMarker tone={rt} />}</td>
                  )}
                  {attrs.map((a) => {
                    const ct = cellTones[`${i}:${a}`];
                    const colTone = attrTones[a];
                    const custom = renderCell?.(row, a, i);
                    return (
                      <td
                        key={a}
                        className={`px-3 py-2 whitespace-nowrap ${
                          ct
                            ? `${toneMeta[ct].bg} font-semibold ${toneMeta[ct].text} ring-2 ring-inset ${toneMeta[ct].ring}`
                            : colTone
                              ? toneMeta[colTone].bg
                              : ""
                        }`}
                      >
                        {ct && <span className="sr-only">{toneMeta[ct].label}: </span>}
                        {custom !== undefined ? custom : show(row[a])}
                      </td>
                    );
                  })}
                </motion.tr>
              );
            })}
          </AnimatePresence>
        </tbody>
      </table>
    </ScrollX>
  );
}

function RowMarker({ tone }: { tone: Tone }) {
  const m = toneMeta[tone];
  const Icon = m.icon;
  return (
    <span className={m.text} title={m.label}>
      <Icon className="inline h-4 w-4" aria-hidden />
      <span className="sr-only">{m.label}</span>
    </span>
  );
}
