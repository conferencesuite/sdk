// Guards the published spec (openapi/openapi.json): valid, OpenAPI 3.1, and nothing administrative in it.
// The suite generates it from an allowlist (`yarn openapi` there); this is the last check before it is published.
// Usage: node scripts/check-openapi.mjs
import { readFileSync } from "node:fs";

const spec = JSON.parse(readFileSync(new URL("../openapi/openapi.json", import.meta.url), "utf8"));
const problems = [];

if (!/^3\.1\./.test(spec.openapi ?? "")) problems.push(`openapi is ${spec.openapi}, expected 3.1.x`);
if (!spec.info?.title || !spec.info?.version) problems.push("info.title and info.version are required");

const ids = new Set();
for (const [path, item] of Object.entries(spec.paths ?? {})) {
  if (/admin|export|banner|billing|platform|stripe\/account|by-name/.test(path)) problems.push(`${path}: looks administrative or internal`);
  for (const [method, op] of Object.entries(item)) {
    if (!["get", "put", "post", "delete", "patch"].includes(method)) continue;
    if (!op.operationId) problems.push(`${method} ${path}: no operationId`);
    else if (ids.has(op.operationId)) problems.push(`duplicate operationId ${op.operationId}`);
    ids.add(op.operationId);
    if (/^admin/i.test(op.summary ?? "") || (op.tags ?? []).some((t) => /admin|banner/i.test(t))) problems.push(`${method} ${path}: administrative (${op.summary})`);
  }
}
const text = JSON.stringify(spec);
if (/service[_ -]?role|sk_live|sk_test|SUPABASE_SERVICE/i.test(text)) problems.push("mentions a secret key");

if (problems.length) {
  console.error(problems.map((p) => `FAIL ${p}`).join("\n"));
  process.exit(1);
}
console.log(`ok   openapi/openapi.json: ${ids.size} operations, nothing administrative`);
