import assert from "node:assert/strict";
import test from "node:test";
import { createHandler } from "../api/interest.js";

const entry = { name: "Test Resident", contact: "resident@example.com", area: "Lekki Phase 1", consent: true };

async function submit(body, { method = "POST", type = "application/json", save, length, origin } = {}) {
  const writes = [];
  const handler = createHandler(save ?? (async (...args) => writes.push(args)));
  const req = { method, body, headers: { "content-type": type, "content-length": length, origin } };
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    end() {},
    json(payload) { this.payload = payload; },
  };
  await handler(req, res);
  return { ...res, writes };
}

test("writes a private record with an opaque filename and only expected fields", async () => {
  const result = await submit({ ...entry, extra: "ignored", name: " Test Resident " });
  assert.equal(result.code, 201);
  assert.equal(result.payload.ok, true);
  assert.equal(result.writes.length, 1);
  const [[path, data, options]] = result.writes;
  assert.match(path, /^registrations\/[\da-f-]{36}\.json$/);
  assert.equal(options.access, "private");
  assert.equal(options.allowOverwrite, false);
  const { submittedAt, ...stored } = JSON.parse(data);
  assert.ok(Date.parse(submittedAt));
  assert.deepEqual(stored, { ...entry, company: "" });
});

test("accepts WhatsApp numbers and common Island office areas", async () => {
  for (const area of ["VI", "Ikoyi", "Lekki Phase 1"]) {
    const { code } = await submit({ ...entry, contact: "+234 800 000 0000", area });
    assert.equal(code, 201);
  }
});

test("never writes incomplete, unconsented or invalid entries", async () => {
  for (const invalid of [null, {}, { consent: "true" }, { consent: false }, { name: [] },
    { contact: "abc1234567890" }, { area: "2 Example Road" }, { company: "x".repeat(81) }]) {
    const { code, writes } = await submit(invalid && Object.keys(invalid).length ? { ...entry, ...invalid } : invalid);
    assert.equal(code, 400);
    assert.equal(writes.length, 0);
  }
});

test("only accepts bounded JSON POST requests", async () => {
  for (const [options, status] of [[{ method: "GET" }, 405], [{ type: "text/plain" }, 415], [{ length: 8001 }, 413]]) {
    const { code, writes } = await submit(entry, options);
    assert.equal(code, status);
    assert.equal(writes.length, 0);
  }
});

test("allows preflight and registration from the original Pages link only for the expected origin", async () => {
  const origin = "https://colourfulrhythm.github.io";
  const preflight = await submit(null, { method: "OPTIONS", origin });
  assert.equal(preflight.code, 204);
  assert.equal(preflight.headers["Access-Control-Allow-Origin"], origin);
  assert.equal(preflight.writes.length, 0);
  const post = await submit(entry, { origin });
  assert.equal(post.headers["Access-Control-Allow-Origin"], origin);
  assert.equal(post.code, 201);
  const other = await submit(null, { method: "OPTIONS", origin: "https://example.com" });
  assert.equal(other.headers["Access-Control-Allow-Origin"], undefined);
});

test("a storage failure cannot report success or leak the exception", async () => {
  const result = await submit(entry, { save: async () => { throw new Error("private detail"); } });
  assert.equal(result.code, 503);
  assert.deepEqual(result.payload, { ok: false });
});
