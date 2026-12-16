import type { MDXComponents } from "mdx/types";
import { ScrollX } from "@/components/ui/ScrollX";
import { lessonComponents } from "@/components/lesson/mdx";

/** Every lesson component is available in MDX without an import. */
export function useMDXComponents(): MDXComponents {
  return {
    table: (props) => (
      <ScrollX label="Table">
        <table {...props} />
      </ScrollX>
    ),
    // Code blocks scroll sideways on small screens instead of widening the page.
    pre: (props) => (
      <ScrollX label="Code" className="rounded-md border border-border bg-surface-2">
        <pre {...props} className="p-3 font-mono text-sm" />
      </ScrollX>
    ),
    ...lessonComponents,
  };
}
