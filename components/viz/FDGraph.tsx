"use client";

import {
  Background,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import { candidateKeys, primeAttributes } from "@/engine/keys";
import { classifyFD, type FDKind } from "@/engine/normalForms";
import type { Attr, FD, Relation, Tone } from "@/engine/types";
import { fdId, fmtFD } from "@/engine/util";
import { ToneBadge } from "@/components/ui/ToneBadge";
import { useCssVars } from "./useCssVars";

export const kindTone: Record<FDKind, Tone> = {
  trivial: "info",
  full: "fixed",
  partial: "partial",
  transitive: "transitive",
  "non-key-determinant": "violation",
};

export const kindLabel: Record<FDKind, string> = {
  trivial: "Trivial",
  full: "Full (key)",
  partial: "Partial",
  transitive: "Transitive",
  "non-key-determinant": "Non-key determinant",
};

const toneVar: Record<Tone, string> = {
  key: "pk",
  fk: "fk",
  partial: "partial",
  transitive: "transitive",
  violation: "violation",
  fixed: "fixed",
  info: "accent",
};

type AttrData = { label: string; isKey: boolean; highlighted: boolean };

function AttrNode({ data }: NodeProps<Node<AttrData>>) {
  return (
    <div
      className={`rounded-md border-2 bg-surface px-3 py-1.5 font-mono text-xs font-semibold shadow-sm ${
        data.highlighted
          ? "border-accent ring-2 ring-accent/40"
          : data.isKey
            ? "border-pk"
            : "border-border-strong"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !bg-border-strong" />
      {data.isKey && <span className="mr-1 text-pk-text">PK</span>}
      {data.label}
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !bg-border-strong" />
    </div>
  );
}

function JunctionNode() {
  return (
    <div
      className="h-3 w-3 rounded-full border-2 border-border-strong bg-surface"
      title="Combined left side"
    >
      <Handle type="target" position={Position.Left} className="!opacity-0" />
      <Handle type="source" position={Position.Right} className="!opacity-0" />
    </div>
  );
}

const nodeTypes = { attr: AttrNode, junction: JunctionNode };

/** Rank each attribute by how far it sits from the "source" attributes. */
function rankAttrs(attrs: Attr[], fds: FD[]): Map<Attr, number> {
  const rank = new Map(attrs.map((a) => [a, 0]));
  for (let pass = 0; pass < attrs.length; pass++) {
    let changed = false;
    for (const fd of fds) {
      const base = Math.max(...fd.lhs.map((a) => rank.get(a) ?? 0)) + 1;
      for (const b of fd.rhs) {
        if (fd.lhs.includes(b)) continue;
        if ((rank.get(b) ?? 0) < base && base < attrs.length) {
          rank.set(b, base);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return rank;
}

export interface FDGraphProps {
  relation: Relation;
  /** Attributes to emphasise (e.g. the current closure). */
  highlightAttrs?: Attr[];
  /** FD ids to emphasise. */
  highlightFDs?: string[];
  /** If given, dragging from one attribute to another adds an FD. */
  onConnectFD?: (fd: FD) => void;
  /** Hide the text list under the diagram. */
  hideList?: boolean;
}

/**
 * Dependency diagram (CLAUDE.md §7.3). Attributes are boxes; arrows are FDs,
 * coloured by their classification. A multi-attribute left side joins at a small dot.
 * The list underneath gives the same information as text.
 */
export function FDGraph({
  relation,
  highlightAttrs = [],
  highlightFDs = [],
  onConnectFD,
  hideList,
}: FDGraphProps) {
  const colors = useCssVars([
    "pk",
    "fk",
    "partial",
    "transitive",
    "violation",
    "fixed",
    "accent",
    "border-strong",
  ] as const);

  const { nodes, edges, classified, height } = useMemo(() => {
    let keyAttrs = new Set<Attr>();
    let info: { keys: Attr[][]; prime: Set<Attr> } | undefined;
    try {
      const keys = candidateKeys(relation).result;
      info = { keys, prime: new Set(primeAttributes(relation, keys)) };
      keyAttrs = new Set(keys[0]);
    } catch {
      /* invalid relation: draw without classification */
    }
    const rank = rankAttrs(relation.attrs, relation.fds);
    const cols = new Map<number, Attr[]>();
    for (const a of relation.attrs) cols.set(rank.get(a)!, [...(cols.get(rank.get(a)!) ?? []), a]);
    const pos = new Map<Attr, { x: number; y: number }>();
    for (const [r, as] of cols) as.forEach((a, i) => pos.set(a, { x: r * 240, y: i * 64 }));
    const maxCol = Math.max(...[...cols.values()].map((c) => c.length));

    const nodes: Node[] = relation.attrs.map((a) => ({
      id: `a:${a}`,
      type: "attr",
      position: pos.get(a)!,
      data: {
        label: a,
        isKey: keyAttrs.has(a),
        highlighted: highlightAttrs.includes(a),
      } satisfies AttrData,
      ariaLabel: `${a}${keyAttrs.has(a) ? " (primary key)" : ""}`,
    }));
    const edges: Edge[] = [];
    const classified: { fd: FD; kind: FDKind | null }[] = [];

    relation.fds.forEach((fd, idx) => {
      let kind: FDKind | null = null;
      if (info) {
        try {
          kind = classifyFD(fd, relation, info).kind;
        } catch {
          kind = null;
        }
      }
      classified.push({ fd, kind });
      const tone = kind ? kindTone[kind] : "info";
      const hot = highlightFDs.includes(fdId(fd));
      const color = colors[toneVar[tone] as keyof typeof colors];
      const style = { stroke: color, strokeWidth: hot ? 3.5 : 2 };
      const marker = { type: MarkerType.ArrowClosed, color, width: 18, height: 18 };
      const rhs = fd.rhs.filter((b) => !fd.lhs.includes(b) && pos.has(b));
      const lhs = fd.lhs.filter((a) => pos.has(a));
      if (lhs.length === 0 || rhs.length === 0) return;

      if (lhs.length === 1) {
        for (const b of rhs)
          edges.push({
            id: `e${idx}:${lhs[0]}>${b}`,
            source: `a:${lhs[0]}`,
            target: `a:${b}`,
            style,
            markerEnd: marker,
            animated: hot,
            ariaLabel: fmtFD(fd),
          });
      } else {
        const jid = `j:${idx}`;
        const xs = lhs.map((a) => pos.get(a)!);
        nodes.push({
          id: jid,
          type: "junction",
          position: {
            x: Math.max(...xs.map((p) => p.x)) + 150,
            y: xs.reduce((s, p) => s + p.y, 0) / xs.length + 8,
          },
          data: {},
          selectable: false,
          focusable: false,
        });
        for (const a of lhs)
          edges.push({ id: `e${idx}:${a}>j`, source: `a:${a}`, target: jid, style });
        for (const b of rhs)
          edges.push({
            id: `e${idx}:j>${b}`,
            source: jid,
            target: `a:${b}`,
            style,
            markerEnd: marker,
            animated: hot,
            ariaLabel: fmtFD(fd),
          });
      }
    });

    return { nodes, edges, classified, height: Math.max(220, maxCol * 64 + 60) };
  }, [relation, highlightAttrs, highlightFDs, colors]);

  const onConnect = (c: Connection) => {
    if (!onConnectFD || !c.source?.startsWith("a:") || !c.target?.startsWith("a:")) return;
    const a = c.source.slice(2);
    const b = c.target.slice(2);
    if (a !== b) onConnectFD({ lhs: [a], rhs: [b] });
  };

  return (
    <figure className="space-y-3">
      <div className="w-full rounded-lg border border-border bg-surface-2" style={{ height }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.15 }}
          nodesDraggable
          nodesConnectable={!!onConnectFD}
          deleteKeyCode={null}
          edgesFocusable={false}
          onConnect={onConnect}
          zoomOnScroll={false}
          panOnScroll={false}
          preventScrolling={false}
          proOptions={{ hideAttribution: true }}
          aria-label={`Dependency diagram for ${relation.name}`}
        >
          <Background gap={24} size={1} />
        </ReactFlow>
      </div>
      {!hideList && (
        <figcaption>
          <ul className="space-y-1.5" aria-label="Dependencies">
            {classified.map(({ fd, kind }, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <code className={`font-mono ${highlightFDs.includes(fdId(fd)) ? "font-bold" : ""}`}>
                  {fmtFD(fd)}
                </code>
                {kind && <ToneBadge tone={kindTone[kind]} label={kindLabel[kind]} />}
              </li>
            ))}
          </ul>
          {onConnectFD && (
            <p className="mt-2 text-sm text-muted">
              Tip: drag from the right edge of one attribute to another to add a dependency.
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
}
