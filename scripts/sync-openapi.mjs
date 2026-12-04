// Copies the suite's generated public spec into this repository. The suite owns the contract
// (`yarn openapi` there writes docs/openapi.public.json); this repo only publishes it.
// Usage: node scripts/sync-openapi.mjs [path to the suite checkout, default ../suite]
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";

const suite = path.resolve(process.argv[2] ?? "../suite");
const from = path.join(suite, "docs", "openapi.public.json");
if (!existsSync(from)) {
  console.error(`not found: ${from} (pass the suite checkout as the first argument)`);
  process.exit(1);
}
copyFileSync(from, new URL("../openapi/openapi.json", import.meta.url));
console.log(`copied ${from} to openapi/openapi.json; now run: node scripts/check-openapi.mjs`);
