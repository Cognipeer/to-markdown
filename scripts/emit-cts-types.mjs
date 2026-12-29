// package.json points exports["."].require.types at ./dist/index.d.cts.
// tsc emits ESM declarations (dist/index.d.ts) only, so copy them for CommonJS consumers.
import { copyFileSync, existsSync } from "node:fs";

const source = new URL("../dist/index.d.ts", import.meta.url);
const target = new URL("../dist/index.d.cts", import.meta.url);

if (!existsSync(source)) {
  console.error("dist/index.d.ts is missing; run the TypeScript build first.");
  process.exit(1);
}

copyFileSync(source, target);

const sourceMap = new URL("../dist/index.d.ts.map", import.meta.url);
if (existsSync(sourceMap)) {
  copyFileSync(sourceMap, new URL("../dist/index.d.cts.map", import.meta.url));
}
