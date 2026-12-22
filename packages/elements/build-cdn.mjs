// The files jsDelivr serves straight from the npm package (https://cdn.jsdelivr.net/npm/@conferencesuite/elements): one
// self-contained script that registers all three elements, and one per element for pages that use only one.
import { build } from "esbuild";

const common = { bundle: true, minify: true, format: "esm", target: "es2022", sourcemap: true, legalComments: "none" };
await build({ ...common, entryPoints: { "cs-elements.min": "src/index.ts" }, outdir: "dist/cdn" });
for (const name of ["cs-auth", "cs-schedule", "cs-registration"]) {
  await build({ ...common, entryPoints: { [`${name}.min`]: `src/${name}.ts` }, outdir: "dist/cdn" });
}
console.log("✔ CDN bundles in dist/cdn");
