import { describe, expect, it, vi } from "vitest";
import { resolved } from "../../__tests__/fixtures";
import { SuiteError } from "../../errors";
import type { FormField } from "../../registration/types";
import { type StorageLike, checkUploads, dropzoneSlots, fileSubmissionData, uploadFiles, validateFiles } from "../upload";

const config = resolved();
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const fields: FormField[] = [
  { id: "t", type: "text", title: "Title", description: "", required: true },
  { id: "f1", type: "dropzone", title: "Slides", description: "", required: true },
  { id: "f2", type: "dropzone", title: "Poster", description: "", required: false },
];

describe("file field helpers", () => {
  it("numbers file fields by position among file fields", () => {
    expect([...dropzoneSlots(fields)]).toEqual([["f1", 0], ["f2", 1]]);
  });
  it("sends the slot for a picked file and an empty value otherwise", () => {
    expect(fileSubmissionData(fields, new Set(["f2"]))).toEqual([
      { id: "f1", title: "Slides", value: "" },
      { id: "f2", title: "Poster", value: "1" },
    ]);
  });
  it("only asks for required file fields", () => {
    expect(validateFiles(fields, new Set())).toEqual({ f1: "Attach a file." });
    expect(validateFiles(fields, new Set(["f1"]))).toEqual({});
  });
});

describe("checkUploads", () => {
  it("posts names and sizes and returns the suite's answer untouched", async () => {
    const results = [{ name: "a.pdf", ok: false, reason: "too_large", message: "This file is too large." }];
    const fetch = vi.fn().mockResolvedValue(reply(200, { results }));
    const out = await checkUploads(config, "form-1", [{ name: "a.pdf", size: 9 }], { fetch, token: "t" });
    expect(out).toEqual(results);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://suite.test/api/form/upload/check");
    expect(JSON.parse(init.body)).toEqual({ form_id: "form-1", files: [{ name: "a.pdf", size: 9 }] });
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer t");
  });
  it("types a refusal for signed-out people", async () => {
    const fetch = vi.fn().mockResolvedValue(reply(403, { message: "Forbidden" }));
    await expect(checkUploads(config, "f", [{ name: "a", size: 1 }], { fetch })).rejects.toMatchObject({ code: "sign_in_to_upload", status: 403 });
  });
  it("types a closed plan", async () => {
    const fetch = vi.fn().mockResolvedValue(reply(402, {}));
    await expect(checkUploads(config, "f", [{ name: "a", size: 1 }], { fetch })).rejects.toMatchObject({ code: "uploads_closed" });
  });
  it("passes other failures through as SuiteError", async () => {
    const fetch = vi.fn().mockResolvedValue(reply(429, { message: "Too many requests" }));
    await expect(checkUploads(config, "f", [{ name: "a", size: 1 }], { fetch })).rejects.toBeInstanceOf(SuiteError);
    await expect(checkUploads(config, "f", [{ name: "a", size: 1 }], { fetch: vi.fn().mockRejectedValue(new Error("x")) })).rejects.toMatchObject({ code: "network" });
  });
});

function storage(results: Record<string, { ok: boolean; message?: string }>) {
  const upload = vi.fn(async (path: string) => {
    const r = results[path] ?? { ok: true };
    return r.ok ? { data: { path }, error: null } : { data: null, error: { message: r.message ?? "boom" } };
  });
  return { upload, storage: { from: vi.fn(() => ({ upload })) } as unknown as StorageLike };
}
const blob = (name = "a.pdf") => Object.assign(new Blob(["x"]), { name });

describe("uploadFiles", () => {
  it("stores at <org>/<submission>/<slot> in the submissions bucket, then registers the paths", async () => {
    const { upload, storage: s } = storage({});
    const fetch = vi.fn().mockResolvedValue(reply(200, { uploads: ["o/s/0", "o/s/1"], rejected: [] }));
    const progress = vi.fn();
    const out = await uploadFiles(config, { orgId: "o", submissionId: "s", items: [{ slot: 0, file: blob() }, { slot: 1, file: blob() }], onProgress: progress }, { fetch, storage: s });
    expect(s.from).toHaveBeenCalledWith("submissions");
    expect(upload.mock.calls.map((c) => c[0]).sort()).toEqual(["o/s/0", "o/s/1"]);
    expect((upload.mock.calls[0] as unknown[])[2]).toEqual({ upsert: true });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ submission_id: "s", updates: [{ index: 0, path: "o/s/0" }, { index: 1, path: "o/s/1" }] });
    expect(out).toEqual({ saved: [0, 1], failed: [] });
    expect(progress).toHaveBeenLastCalledWith(2, 2);
  });
  it("reports a storage failure per slot and registers the rest", async () => {
    const { storage: s } = storage({ "o/s/0": { ok: false, message: "denied" } });
    const fetch = vi.fn().mockResolvedValue(reply(200, { uploads: [null, "o/s/1"], rejected: [] }));
    const out = await uploadFiles(config, { orgId: "o", submissionId: "s", items: [{ slot: 0, file: blob() }, { slot: 1, file: blob() }] }, { fetch, storage: s });
    expect(out.saved).toEqual([1]);
    expect(out.failed).toEqual([{ slot: 0, message: "denied" }]);
    expect(JSON.parse(fetch.mock.calls[0][1].body).updates).toEqual([{ index: 1, path: "o/s/1" }]);
  });
  it("shows the suite's own words when it turns a file away on registration", async () => {
    const { storage: s } = storage({});
    const fetch = vi.fn().mockResolvedValue(reply(200, { uploads: [null], rejected: [{ name: "File 1", message: "Larger than the limit." }] }));
    const out = await uploadFiles(config, { orgId: "o", submissionId: "s", items: [{ slot: 0, file: blob() }] }, { fetch, storage: s });
    expect(out).toEqual({ saved: [], failed: [{ slot: 0, message: "Larger than the limit." }] });
  });
  it("does not call the suite when nothing was stored", async () => {
    const { storage: s } = storage({ "o/s/0": { ok: false } });
    const fetch = vi.fn();
    const out = await uploadFiles(config, { orgId: "o", submissionId: "s", items: [{ slot: 0, file: blob() }] }, { fetch, storage: s });
    expect(fetch).not.toHaveBeenCalled();
    expect(out.failed).toHaveLength(1);
  });
  it("fails every stored slot (never throws) when registering fails", async () => {
    const { storage: s } = storage({});
    const fetch = vi.fn().mockResolvedValue(reply(500, { message: "Internal server error" }));
    const out = await uploadFiles(config, { orgId: "o", submissionId: "s", items: [{ slot: 0, file: blob() }] }, { fetch, storage: s });
    expect(out).toEqual({ saved: [], failed: [{ slot: 0, message: "Internal server error" }] });
  });
});
