import type { Attr, FD } from "@/engine/types";
import { fmtFD, fmtList } from "@/engine/util";

/** Attribute names, FDs and sets always render in mono (CLAUDE.md §6.3). */
export const Attrs = ({ attrs }: { attrs: Attr[] }) => (
  <code className="font-mono text-[0.92em]">{fmtList(attrs)}</code>
);
export const SetOf = ({ attrs }: { attrs: Attr[] }) => (
  <code className="font-mono text-[0.92em]">{`{${fmtList(attrs)}}`}</code>
);
export const FDText = ({ fd }: { fd: FD }) => (
  <code className="font-mono text-[0.92em]">{fmtFD(fd)}</code>
);
