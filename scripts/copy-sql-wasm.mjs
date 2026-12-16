// Copies sql.js's WebAssembly file into public/ so the site serves it itself
// (no CDN, CLAUDE.md §2). Runs before `next dev` and `next build`.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("sql.js"));
mkdirSync("public/sql", { recursive: true });
copyFileSync(join(dist, "sql-wasm-browser.wasm"), "public/sql/sql-wasm-browser.wasm");
console.log("sql.js: copied sql-wasm-browser.wasm to public/sql/");
