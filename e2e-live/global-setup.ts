/**
 * Reset the demo organizations before the run, when told how. The reset is the suite's `demo-reset` function
 * (rules are in the database: only listed, test-mode organizations); this only calls it. Without the URL and
 * secret the run goes ahead against whatever state the organization is in.
 */
export default async function globalSetup() {
  const url = process.env.DEMO_RESET_URL;
  const secret = process.env.DEMO_RESET_SECRET;
  if (!url || !secret) {
    console.log("[live] DEMO_RESET_URL / DEMO_RESET_SECRET not set: not resetting the demo organizations first");
    return;
  }
  const res = await fetch(url, { method: "POST", headers: { "x-demo-reset-secret": secret } });
  if (!res.ok) throw new Error(`demo reset failed: ${res.status} ${await res.text()}`);
  console.log("[live] demo organizations reset:", JSON.stringify(await res.json()).slice(0, 300));
}
