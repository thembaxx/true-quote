import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/speech/route";

let db: DatabaseSync;
vi.mock("@/lib/db", () => ({ store: () => db }));
const upstream = vi.fn();
function request(extra: Record<string, unknown> = {}) {
  return POST(
    new Request("https://desk.example/api/speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-real-ip": String(extra.provider ?? "azure"),
      },
      body: JSON.stringify({ consent: true, text: "hello", voice: "en-ZA-LeahNeural", ...extra }),
    }),
  );
}
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE speech_usage(month TEXT PRIMARY KEY, used INTEGER NOT NULL)");
  vi.stubEnv("DATA_DIR", "test");
  vi.stubEnv("GEMINI_TTS_ENABLED", "0");
  vi.stubEnv("GEMINI_TTS_API_KEY", "");
  vi.stubEnv("ELEVENLABS_API_KEY", "");
  vi.stubEnv("AZURE_SPEECH_KEY", "test-only");
  vi.stubEnv("AZURE_SPEECH_REGION", "testregion");
  vi.stubEnv("AZURE_SPEECH_MONTHLY_LIMIT", "10");
  vi.stubGlobal(
    "fetch",
    upstream
      .mockReset()
      .mockImplementation(() =>
        Promise.resolve(new Response("audio", { headers: { "Content-Type": "audio/mpeg" } })),
      ),
  );
});
afterEach(() => {
  db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("speech proxy", () => {
  it("stays unavailable without credentials and never returns secrets", async () => {
    vi.stubEnv("AZURE_SPEECH_KEY", "");
    expect(await GET().json()).toEqual({ available: false, providers: [] });
    expect((await request()).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("requires consent and an allowed voice", async () => {
    expect((await request({ consent: false })).status).toBe(400);
    expect((await request({ voice: "constructor" })).status).toBe(400);
    expect((await request({ text: "x".repeat(4001) })).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("escapes SSML and serves private MP3 responses", async () => {
    const response = await request({ text: "<A>" });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect(upstream.mock.calls[0][1].body).toContain("&lt;A&gt;");
    expect(upstream.mock.calls[0][0]).toBe(
      "https://testregion.tts.speech.microsoft.com/cognitiveservices/v1",
    );
  });
  it("atomically reserves the budget across concurrent requests", async () => {
    const responses = await Promise.all([request(), request(), request()]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 200, 429]);
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(db.prepare("SELECT used FROM speech_usage").get()?.used).toBe(10);
  });
});

it("keeps speech opt-in separate from the chat key and returns Gemini WAV audio", async () => {
  vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-only");
  const input = { provider: "gemini", voice: "Kore" };
  expect((await request(input)).status).toBe(503);
  vi.stubEnv("GEMINI_TTS_ENABLED", "1");
  expect(await GET().json()).toEqual({ available: true, providers: ["gemini", "azure"] });
  const audio = Buffer.from("RIFF0000WAVE" + "0".repeat(40));
  upstream.mockResolvedValueOnce(
    Response.json({
      steps: [
        { type: "model_output", content: [{ type: "audio", data: audio.toString("base64") }] },
      ],
    }),
  );
  const response = await request(input);
  expect(response.headers.get("content-type")).toBe("audio/wav");
  expect(Buffer.from(await response.arrayBuffer())).toEqual(audio);
  const [url, init] = upstream.mock.calls[0];
  expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
  expect(init.headers["x-goog-api-key"]).toBe("test-only");
  expect(JSON.parse(init.body)).toMatchObject({
    store: false,
    generation_config: { speech_config: [{ voice: "Kore" }] },
  });
});
it("isolates provider budgets and refuses mismatched voices or missing consent", async () => {
  vi.stubEnv("ELEVENLABS_API_KEY", "example");
  vi.stubEnv("ELEVENLABS_MONTHLY_LIMIT", "5");
  const input = { provider: "elevenlabs", voice: "EXAVITQu4vr4xnSDxMaL" };
  expect((await request({ ...input, consent: false })).status).toBe(400);
  expect((await request({ ...input, voice: "Kore" })).status).toBe(400);
  expect((await request({ ...input, voice: "OZ0L6eISlOejga3XjDFt" })).status).toBe(400);
  expect((await request(input)).status).toBe(200);
  expect((await request(input)).status).toBe(429);
  expect((await request()).status).toBe(200);
  expect(upstream.mock.calls[0][0]).toContain("/v1/text-to-speech/" + input.voice + "?");
  expect(upstream.mock.calls[0][1].headers["xi-api-key"]).toBe("example");
  expect(upstream).toHaveBeenCalledTimes(2);
});
