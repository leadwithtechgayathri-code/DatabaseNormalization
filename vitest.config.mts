import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  test: {
    include: [
      "content/**/*.test.ts",
      "engine/**/*.test.ts",
      "datasets/**/*.test.ts",
      "components/**/*.test.tsx",
    ],
    environment: "node",
  },
});
