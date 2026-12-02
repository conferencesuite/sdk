// Guards tree shaking: bundles a consumer that imports one thing from the BUILT packages and fails if
// unrelated code comes along. Run after `yarn build`. Usage: node scripts/check-treeshake.mjs
import path from "node:path";
import { build } from "esbuild";

const root = process.cwd();
const peers = ["react", "react-dom", "react/jsx-runtime", "@ark-ui/react/*", "lucide-react", "@stripe/stripe-js"];

async function bundle(code) {
  const r = await build({
    stdin: { contents: code, resolveDir: path.join(root, "packages/ui"), loader: "ts" },
    bundle: true, minify: true, format: "esm", platform: "browser", write: false, logLevel: "silent", external: peers,
  });
  return r.outputFiles[0].text;
}

// [what is imported, max bytes, markers that must NOT appear in the output]
const cases = [
  ["a core helper", `import { formatDay } from "@conferencesuite/core/registration/options"; console.log(formatDay);`, 2_000, ["zonedParts", "safeParse", "createBrowserClient"]],
  ["money helpers", `import { formatMoney } from "@conferencesuite/core/money"; console.log(formatMoney);`, 4_000, ["zonedParts", "safeParse"]],
  ["schedule time helpers", `import { zonedParts } from "@conferencesuite/core/schedule/time"; console.log(zonedParts);`, 4_000, ["safeParse", "createBrowserClient"]],
  ["one small ui component", `import { RegistrationCta } from "@conferencesuite/ui/RegistrationCta"; console.log(RegistrationCta);`, 12_000, ["zonedParts", "SchedulePage", "initEmbeddedCheckout"]],
];

let failed = false;
for (const [name, code, max, banned] of cases) {
  const out = await bundle(code);
  const hits = banned.filter((m) => out.includes(m));
  const ok = out.length <= max && hits.length === 0;
  console.log(`${ok ? "ok  " : "FAIL"} ${name.padEnd(26)} ${String(out.length).padStart(6)} bytes (max ${max})${hits.length ? ` unexpected: ${hits.join(", ")}` : ""}`);
  if (!ok) failed = true;
}
process.exit(failed ? 1 : 0);
