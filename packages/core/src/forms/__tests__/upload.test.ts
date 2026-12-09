import { describe, expect, it, vi } from "vitest";
import { resolved } from "../../__tests__/fixtures";
import { SuiteError } from "../../errors";
import type { FormField } from "../../registration/types";
import { type PutFile, checkUploads, dropzoneSlots, fileSubmissionData, signUploads, uploadFiles, validateFiles } from "../upload";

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
  it("reads the answer under `files` as well as `results`", async () => {
    const fetch = vi.fn().mockResolvedValue(reply(200, { files: [{ name: "a.pdf", ok: true }] }));
    expect(await checkUploads(config, "f", [{ name: "a.pdf", size: 1 }], { fetch })).toEqual([{ name: "a.pdf", ok: true }]);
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

const blob = (name = "a.pdf", body = "x") => Object.assign(new Blob([body]), { name });
const signed = (slot: number) => ({ slot, ok: true, url: `https://r2.test/o/s/${slot}?sig=1`, method: "PUT", headers: { "content-type": "application/pdf" }, expires_in: 300 });
const base = { orgId: "o", formId: "f", submissionId: "s" };

describe("signUploads", () => {
  it("posts the slots with names, sizes and content types, with the token", async () => {
    const fetch = vi.fn().mockResolvedValue(reply(200, { uploads: [signed(0)] }));
    const out = await signUploads(config, { formId: "f", submissionId: "s", files: [{ slot: 0, name: "a.pdf", size: 3, contentType: "application/pdf" }, { slot: 1, name: "b", size: 1 }] }, { fetch, token: "t" });
    expect(out).toEqual([signed(0)]);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://suite.test/api/form/upload/sign");
    expect(JSON.parse(init.body)).toEqual({
      form_id: "f",
      submission_id: "s",
      files: [{ slot: 0, name: "a.pdf", size: 3, content_type: "application/pdf" }, { slot: 1, name: "b", size: 1 }],
    });
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer t");
  });
  it("types the same refusals as the check", async () => {
    const f = (status: number) => vi.fn().mockResolvedValue(reply(status, {}));
    await expect(signUploads(config, { formId: "f", submissionId: "s", files: [] }, { fetch: f(403) })).rejects.toMatchObject({ code: "sign_in_to_upload" });
    await expect(signUploads(config, { formId: "f", submissionId: "s", files: [] }, { fetch: f(402) })).rejects.toMatchObject({ code: "uploads_closed" });
  });
});

/** The suite: sign answers per slot, register answers once */
function suite(o: { sign?: (slots: number[]) => unknown[]; register?: unknown | number } = {}) {
  return vi.fn().mockImplementation(async (url: string, init: RequestInit) => {
    const body = JSON.parse(init.body as string);
    if (url.endsWith("/upload/sign")) return reply(200, { uploads: o.sign ? o.sign(body.files.map((f: { slot: number }) => f.slot)) : body.files.map((f: { slot: number }) => signed(f.slot)) });
    if (typeof o.register === "number") return reply(o.register, { message: "Internal server error" });
    return reply(200, o.register ?? { uploads: body.updates.reduce((a: (string | null)[], u: { index: number; path: string }) => Object.assign(a, { [u.index]: u.path }), []), rejected: [] });
  });
}

describe("uploadFiles", () => {
  it("signs, PUTs each file to its URL with exactly the signed headers, then registers <org>/<submission>/<slot>", async () => {
    const fetch = suite();
    const put = vi.fn<PutFile>().mockResolvedValue();
    const progress = vi.fn();
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }, { slot: 1, file: blob() }], onProgress: progress }, { fetch, put });
    expect(put.mock.calls.map((c) => c[0].url).sort()).toEqual(["https://r2.test/o/s/0?sig=1", "https://r2.test/o/s/1?sig=1"]);
    expect(put.mock.calls[0][0]).toMatchObject({ method: "PUT", headers: { "content-type": "application/pdf" } });
    const register = fetch.mock.calls.find(([u]) => u.endsWith("/api/form/upload"))!;
    expect(JSON.parse(register[1].body as string)).toEqual({ submission_id: "s", updates: [{ index: 0, path: "o/s/0" }, { index: 1, path: "o/s/1" }] });
    expect(out).toEqual({ saved: [0, 1], failed: [] });
    expect(progress).toHaveBeenLastCalledWith({ filesDone: 2, filesTotal: 2, loaded: 2, total: 2 });
  });
  it("registers the key the suite signed, which carries the version once the entry has had earlier ones", async () => {
    const fetch = suite({ sign: (slots) => slots.map((slot) => ({ ...signed(slot), key: `o/s/v2/${slot}` })) });
    const put = vi.fn<PutFile>().mockResolvedValue();
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }] }, { fetch, put });
    const register = fetch.mock.calls.find(([u]) => u.endsWith("/api/form/upload"))!;
    expect(JSON.parse(register[1].body as string).updates).toEqual([{ index: 0, path: "o/s/v2/0" }]);
    expect(out).toEqual({ saved: [0], failed: [] });
  });
  it("reports byte progress from the sender", async () => {
    const put = vi.fn<PutFile>(async ({ onProgress }) => {
      onProgress?.(5, 10);
    });
    const progress = vi.fn();
    await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob("a", "0123456789") }], onProgress: progress }, { fetch: suite(), put });
    expect(progress).toHaveBeenCalledWith({ filesDone: 0, filesTotal: 1, loaded: 5, total: 10 });
  });
  it("tells a file the suite will not sign apart from the rest, in the suite's words, and sends the others", async () => {
    const fetch = suite({ sign: () => [{ slot: 0, ok: false, reason: "too_large", message: "Too big." }, signed(1)] });
    const put = vi.fn<PutFile>().mockResolvedValue();
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }, { slot: 1, file: blob() }] }, { fetch, put });
    expect(put).toHaveBeenCalledTimes(1);
    expect(out).toEqual({ saved: [1], failed: [{ slot: 0, message: "Too big.", reason: "too_large" }] });
  });
  it("fails a file whose PUT fails (and still registers the rest), so it can be tried again", async () => {
    const fetch = suite();
    const put = vi.fn<PutFile>(async ({ url }) => {
      if (url.includes("/0?")) throw new SuiteError("x", "storage_failed", 403);
    });
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }, { slot: 1, file: blob() }] }, { fetch, put });
    expect(out.saved).toEqual([1]);
    expect(out.failed).toEqual([{ slot: 0, message: "The file server did not accept this file. Try again.", reason: "upload_failed" }]);
    const register = fetch.mock.calls.find(([u]) => u.endsWith("/api/form/upload"))!;
    expect(JSON.parse(register[1].body as string).updates).toEqual([{ index: 1, path: "o/s/1" }]);
    // Retrying just that slot works
    const again = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }] }, { fetch, put: vi.fn<PutFile>().mockResolvedValue() });
    expect(again).toEqual({ saved: [0], failed: [] });
  });
  it("says it could not reach the file server on a network failure", async () => {
    const put = vi.fn<PutFile>().mockRejectedValue(new SuiteError("x", "network"));
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }] }, { fetch: suite(), put });
    expect(out.failed[0].message).toMatch(/could not reach the file server/);
  });
  it("shows the suite's own words when it turns a file away on registration", async () => {
    const fetch = suite({ register: { uploads: [null], rejected: [{ name: "File 1", message: "Larger than the limit." }] } });
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }] }, { fetch, put: vi.fn<PutFile>().mockResolvedValue() });
    expect(out).toEqual({ saved: [], failed: [{ slot: 0, message: "Larger than the limit.", reason: "rejected" }] });
  });
  it("does not register when nothing was stored", async () => {
    const fetch = suite();
    const put = vi.fn<PutFile>().mockRejectedValue(new SuiteError("x", "network"));
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }] }, { fetch, put });
    expect(fetch.mock.calls.some(([u]) => u.endsWith("/api/form/upload"))).toBe(false);
    expect(out.failed).toHaveLength(1);
  });
  it("fails every slot (never throws) when signing is refused", async () => {
    const fetch = vi.fn().mockResolvedValue(reply(403, { message: "Forbidden" }));
    const put = vi.fn<PutFile>();
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }, { slot: 1, file: blob() }] }, { fetch, put });
    expect(put).not.toHaveBeenCalled();
    expect(out.failed).toEqual([
      { slot: 0, message: "Sign in to attach files.", reason: "sign_in_to_upload" },
      { slot: 1, message: "Sign in to attach files.", reason: "sign_in_to_upload" },
    ]);
  });
  it("fails every stored slot (never throws) when registering fails", async () => {
    const out = await uploadFiles(config, { ...base, items: [{ slot: 0, file: blob() }] }, { fetch: suite({ register: 500 }), put: vi.fn<PutFile>().mockResolvedValue() });
    expect(out).toEqual({ saved: [], failed: [{ slot: 0, message: "Internal server error", reason: "register_failed" }] });
  });
});
