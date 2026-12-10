// The POST gates both write routes share: streamed body cap, JSON content-type, and the
// cross-origin refusal. Run with `pnpm test`.
import { describe, expect, it } from "vitest";

import { guardPostRequest, isForeignBrowserRequest, readJsonWithLimit } from "@/lib/request-guard";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
      controller.close();
    },
  });
}

function jsonRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/decision", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("readJsonWithLimit", () => {
  it("reads a small JSON body", async () => {
    const read = await readJsonWithLimit(jsonRequest({ action: "confirm" }), 1024);
    expect(read).toEqual({ status: "ok", value: { action: "confirm" } });
  });

  it("rejects a chunked body past the cap without a content-length", async () => {
    const request = new Request("http://localhost/api/decision", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: streamOf(["x".repeat(64), "y".repeat(64)]),
      // Node's fetch implementation requires duplex for a streaming request body.
      duplex: "half",
    } as RequestInit);
    const read = await readJsonWithLimit(request, 32);
    expect(read).toEqual({ status: "too-large" });
  });

  it("rejects a declared oversize before reading", async () => {
    const request = jsonRequest({ pad: "x".repeat(2048) });
    const read = await readJsonWithLimit(request, 32);
    expect(read).toEqual({ status: "too-large" });
  });

  it("reports malformed JSON distinctly from oversize", async () => {
    const request = new Request("http://localhost/api/decision", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    const read = await readJsonWithLimit(request, 1024);
    expect(read).toEqual({ status: "malformed" });
  });
});

describe("guardPostRequest", () => {
  it("refuses a non-JSON content type (the cross-origin simple-request shape)", () => {
    const request = new Request("http://localhost/api/decision", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "{}",
    });
    expect(guardPostRequest(request)?.status).toBe(415);
  });

  it("refuses a foreign Origin even with a JSON body", () => {
    const request = jsonRequest({}, { origin: "https://evil.example" });
    expect(guardPostRequest(request)?.status).toBe(403);
  });

  it("refuses a cross-site fetch signal with no Origin", () => {
    const request = jsonRequest({}, { "sec-fetch-site": "cross-site" });
    expect(guardPostRequest(request)?.status).toBe(403);
    expect(isForeignBrowserRequest(request)).toBe(true);
  });

  it("admits same-origin JSON and header-less API clients", () => {
    expect(guardPostRequest(jsonRequest({}, { origin: "http://localhost" }))).toBeNull();
    expect(guardPostRequest(jsonRequest({}))).toBeNull();
  });
});
