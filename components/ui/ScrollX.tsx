import type { ReactNode } from "react";

/**
 * Horizontal scroll box for wide tables on small screens. It is focusable and named,
 * so keyboard users can scroll it with the arrow keys (WCAG 2.1.1).
 */
export function ScrollX({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={`overflow-x-auto ${className}`}>
      {children}
    </div>
  );
}
