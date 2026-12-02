// Fails when a package we ship (production dependencies of the workspace packages, transitively)
// has a license outside the allowlist. Usage: node scripts/check-licenses.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const ALLOWED = new Set([
  "Apache-2.0", "MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "CC0-1.0", "BlueOak-1.0.0", "Unlicense", "Python-2.0",
]);
const root = process.cwd();
const read = (p) => JSON.parse(readFileSync(p, "utf8"));

function find(name, from) {
  // node_modules lookup, nearest first
  let dir = from;
  for (;;) {
    const p = path.join(dir, "node_modules", name, "package.json");
    if (existsSync(p)) return p;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

const seen = new Map();
const problems = [];
const queue = [];
for (const d of readdirSync(path.join(root, "packages"))) {
  const manifest = path.join(root, "packages", d, "package.json");
  if (existsSync(manifest)) queue.push({ name: read(manifest).name, from: path.dirname(manifest), workspace: true });
}
const workspaces = new Set(queue.map((q) => q.name));

while (queue.length) {
  const { name, from, workspace } = queue.pop();
  const manifestPath = workspace ? path.join(from, "package.json") : find(name, from);
  if (!manifestPath) continue; // an optional dependency that isn't installed on this platform
  if (seen.has(manifestPath)) continue;
  const pkg = read(manifestPath);
  seen.set(manifestPath, pkg);
  if (!workspace) {
    const license = typeof pkg.license === "string" ? pkg.license : pkg.license?.type ?? (pkg.licenses ?? []).map((l) => l.type).join(" OR ");
    const parts = String(license).replace(/[()]/g, "").split(/\s+(?:OR|AND)\s+/);
    // "MIT OR Apache-2.0": any allowed option is enough for OR; every part must be allowed for AND
    const ok = / OR /.test(String(license)) ? parts.some((p) => ALLOWED.has(p)) : parts.every((p) => ALLOWED.has(p));
    if (!ok) problems.push(`${pkg.name}@${pkg.version}: ${license || "no license field"}`);
  }
  const deps = { ...pkg.dependencies, ...pkg.optionalDependencies };
  for (const dep of Object.keys(deps)) {
    if (!workspaces.has(dep)) queue.push({ name: dep, from: path.dirname(manifestPath) });
  }
}

console.log(`checked ${seen.size - workspaces.size} production packages`);
if (problems.length) {
  console.error("License problems:\n" + problems.map((p) => "  " + p).join("\n"));
  process.exit(1);
}
