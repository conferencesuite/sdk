// Publishes every public workspace package whose version is not on npm yet, in dependency order.
//   node scripts/publish.mjs            publish (CI: provenance + trusted publishing, no token needed)
//   DRY_RUN=1 node scripts/publish.mjs  pack and run `npm publish --dry-run`, change nothing
// Each package is packed with `yarn pack` (it rewrites `workspace:` ranges to real versions) and the tarball is
// published with npm, which supports provenance and npm's trusted publishing (OIDC).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dryRun = process.env.DRY_RUN === "1";
const inCi = process.env.GITHUB_ACTIONS === "true";
const root = process.cwd();

const packages = readdirSync(path.join(root, "packages"))
  .map((d) => path.join(root, "packages", d))
  .filter((d) => existsSync(path.join(d, "package.json")))
  .map((dir) => ({ dir, manifest: JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8")) }))
  .filter((p) => !p.manifest.private);

// Dependencies first (core, then react, then ui)
const byName = new Map(packages.map((p) => [p.manifest.name, p]));
const ordered = [];
const visit = (p) => {
  if (ordered.includes(p)) return;
  for (const dep of Object.keys({ ...p.manifest.dependencies, ...p.manifest.peerDependencies })) if (byName.has(dep)) visit(byName.get(dep));
  ordered.push(p);
};
packages.forEach(visit);

function published(name, version) {
  const r = spawnSync("npm", ["view", `${name}@${version}`, "version"], { encoding: "utf8" });
  if (r.status === 0) return r.stdout.trim() === version;
  if (/E404|404 Not Found/.test(r.stderr)) return false;
  throw new Error(`npm view ${name}@${version} failed: ${r.stderr.trim()}`);
}

const out = mkdtempSync(path.join(tmpdir(), "cs-publish-"));
let count = 0;
for (const { dir, manifest } of ordered) {
  const { name, version } = manifest;
  if (published(name, version)) {
    console.log(`skip     ${name}@${version} (already on npm)`);
    continue;
  }
  const tarball = path.join(out, `${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`);
  execFileSync("yarn", ["pack", "--out", tarball], { cwd: dir, stdio: "inherit" });
  const args = ["publish", tarball, "--access", "public"];
  // npm only accepts provenance from a public repository. PUBLISH_PROVENANCE=false is an opt-out for a private or forked run.
  if (inCi && process.env.PUBLISH_PROVENANCE !== "false") args.push("--provenance");
  if (dryRun) args.push("--dry-run");
  console.log(`${dryRun ? "dry run " : "publish "} ${name}@${version}`);
  execFileSync("npm", args, { stdio: "inherit" });
  count++;
}
console.log(count ? `${dryRun ? "would publish" : "published"} ${count} package(s)` : "nothing to publish");
