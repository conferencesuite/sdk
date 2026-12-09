import { describe, expect, it, vi } from "vitest";
import { resolved } from "../../__tests__/fixtures";
import { SuiteError } from "../../errors";
import { getEntryHistory } from "../history";

const config = resolved();
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

describe("getEntryHistory", () => {
  it("asks for the signed-in person's entry on a form and returns the versions as sent", async () => {
    const versions = [{ version: 2, current: true, data: [], saved_at: "2026-12-10T10:00:00Z", files: [{ slot: 0, url: "https://r2/x" }] }];
    const fetch = vi.fn().mockResolvedValue(reply(200, { versions }));
    expect(await getEntryHistory(config, "abstracts", { fetch, token: "t" })).toEqual(versions);
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe(`https://suite.test/api/form/history?form=abstracts&org_id=${config.orgId}`);
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer t");
  });

  it("is an empty list when there is no entry yet", async () => {
    const fetch = vi.fn().mockResolvedValue(reply(404, { message: "Entry not found" }));
    expect(await getEntryHistory(config, "abstracts", { fetch, token: "t" })).toEqual([]);
  });

  it("throws for a guest (401) and for a network failure", async () => {
    const guest = vi.fn().mockResolvedValue(reply(401, { message: "Unauthorized" }));
    await expect(getEntryHistory(config, "abstracts", { fetch: guest })).rejects.toMatchObject({ status: 401 });
    const down = vi.fn().mockRejectedValue(new Error("x"));
    await expect(getEntryHistory(config, "abstracts", { fetch: down, token: "t" })).rejects.toBeInstanceOf(SuiteError);
  });
});
