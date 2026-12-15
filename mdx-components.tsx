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
    ...lessonComponents,
  };
}
