import type { MDXComponents } from "mdx/types";
import { lessonComponents } from "@/components/lesson/mdx";

/** Every lesson component is available in MDX without an import. */
export function useMDXComponents(): MDXComponents {
  return {
    table: (props) => (
      <div className="overflow-x-auto">
        <table {...props} />
      </div>
    ),
    ...lessonComponents,
  };
}
