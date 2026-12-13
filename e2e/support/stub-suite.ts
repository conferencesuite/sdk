/**
 * The suite as the example site's *server* sees it. The specs mock the suite in the browser with `page.route`, which never
 * sees the Next proxy's own requests (it runs on the server): without this the proxy cannot resolve the org, logs
 * "could not resolve the organization" on every request and takes its failure path, so the session-refresh path was never
 * tested. Serves `GET /api/org/by-name/{name}` for the example org and counts how often it was asked (`/__hits`).
 *   node e2e/support/stub-suite.ts   (Node 24 runs TypeScript directly)
 */
import { createServer } from "node:http";
import { ORG, TEST_ORG } from "./mock.ts";

const port = Number(process.env.E2E_STUB_PORT ?? 3199);
let hits = 0;

createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
    res.end(JSON.stringify(body));
  };
  if (url.pathname === "/__hits") return send(200, { hits });
  if (url.pathname === `/api/org/by-name/${TEST_ORG}`) {
    hits += 1;
    return send(200, ORG);
  }
  return send(404, { message: "Not found" });
}).listen(port, () => console.log(`stub suite on :${port}`));
