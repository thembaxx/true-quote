import { test, expect } from "@playwright/test";
import { openReady } from "./open-ready";

// The production build registers a service worker for the offline page; in
// WebKit requests it controls bypass page.route, so the POSTed realtime token
// reached the real server (503 without a key) instead of the fixture.
test.use({ serviceWorkers: "block" });

test("explores medical events and claim costs from a saved voice comparison", async ({
  page,
  request,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const turns = [];
  for (const input of [
    { kind: "medical", adults: 1, children: 0, care: "gp_visit" },
    { kind: "insurance", product: "car", ageYears: 34, sumInsuredZar: 200000, claims: 1 },
  ]) {
    const response = await request.post("/api/realtime/compare", { data: input });
    const comparison = await response.json();
    expect(comparison.rows.length).toBeGreaterThan(0);
    turns.push({
      id: "voice-" + input.kind,
      role: "assistant",
      metadata: { voice: { comparison } },
      parts: [{ type: "text", text: comparison.title }],
    });
  }
  await page.addInitScript((messages) => {
    const id = "datedvoiceexampleseeded123456789";
    sessionStorage.setItem("truequote.chat", id);
    sessionStorage.setItem("truequote.messages." + id, JSON.stringify(messages));
  }, turns);
  await page.goto("/");
  await openReady(page);
  const widgets = page.getByRole("region", { name: "Live comparison" });
  await expect(widgets).toHaveCount(2);
  await widgets.nth(1).getByRole("button", { name: "2 claims" }).click();
  await expect(widgets).toHaveCount(3);
  await expect(widgets.last().getByText("Year including excess").first()).toBeVisible();
  await widgets.first().getByText("Explore out-of-pocket costs").first().click();
  await widgets
    .first()
    .getByRole("button", { name: /Hospital admission.*Example bill/i })
    .first()
    .click();
  await expect(widgets).toHaveCount(4);
  await expect(widgets.last().getByText("Medical aid pays").first()).toBeVisible();
  await widgets
    .last()
    .getByRole("heading")
    .first()
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: info.outputPath("care.png"), animations: "disabled" });
});

test("keeps text available without a browser audio stack", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "AudioContext", { value: undefined });
    Object.defineProperty(window, "SpeechRecognition", { value: undefined });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined });
  });
  await page.goto("/");
  await openReady(page);
  await expect(page.getByRole("button", { name: "Open voice comparison" })).toHaveCount(0);
  await expect(page.getByLabel("What are you comparing?")).toBeEditable();
});

// Headless CI has no audio device: Firefox does not run its Web Audio graph
// and WebKit fails to build the capture context, so a stream from
// createMediaStreamDestination never reaches the encoder there. Install a
// small synthetic Web Audio context instead: the capture processor receives
// silent buffers on a timer and playback buffers end on the clock, which runs
// the same live-call journey in every browser without an audio backend.
function installChromiumMic() {
  if (!navigator.mediaDevices || !window.AudioContext) return;
  Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
    value: async () => {
      const stream = new AudioContext().createMediaStreamDestination().stream;
      Object.assign(window, { liveStream: stream });
      return stream;
    },
  });
}

function installFakeAudio() {
  const clock = () => performance.now() / 1000;
  class FakeTrack {
    enabled = true;
    muted = false;
    readyState = "live";
    private listeners = new Map<string, Set<() => void>>();
    stop() {
      if (this.readyState === "ended") return;
      this.readyState = "ended";
      for (const listener of [...(this.listeners.get("ended") ?? [])]) listener();
    }
    addEventListener(type: string, listener: () => void) {
      const set = this.listeners.get(type) ?? new Set<() => void>();
      set.add(listener);
      this.listeners.set(type, set);
    }
    removeEventListener(type: string, listener: () => void) {
      this.listeners.get(type)?.delete(listener);
    }
  }
  class FakeAudioContext {
    state = "running";
    onstatechange: (() => void) | null = null;
    sampleRate: number;
    destination = {};
    constructor(options?: { sampleRate?: number }) {
      this.sampleRate = options?.sampleRate ?? 48000;
    }
    get currentTime() {
      return clock();
    }
    resume() {
      return Promise.resolve();
    }
    close() {
      return Promise.resolve();
    }
    createMediaStreamSource() {
      return { connect() {}, disconnect() {} };
    }
    createScriptProcessor() {
      let timer: ReturnType<typeof setInterval> | null = null;
      const input = new Float32Array(1024);
      const node = {
        onaudioprocess: null as
          | ((event: { inputBuffer: { getChannelData: (channel: number) => Float32Array } }) => void)
          | null,
        connect() {
          if (timer !== null) return;
          timer = setInterval(() => {
            node.onaudioprocess?.({ inputBuffer: { getChannelData: () => input } });
          }, 40);
        },
        disconnect() {
          if (timer === null) return;
          clearInterval(timer);
          timer = null;
        },
      };
      return node;
    }
    createAnalyser() {
      return {
        fftSize: 256,
        frequencyBinCount: 128,
        getByteTimeDomainData(buffer: Uint8Array) {
          buffer.fill(128);
        },
        connect() {},
        disconnect() {},
      };
    }
    createBuffer(_channels: number, length: number, sampleRate: number) {
      const data = new Float32Array(length);
      return { duration: length / sampleRate, getChannelData: () => data };
    }
    createBufferSource() {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const source = {
        buffer: null as { duration: number } | null,
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {},
        start(when = 0) {
          const delay = Math.max(0, when - clock()) * 1000 + (source.buffer?.duration ?? 0) * 1000;
          timer = setTimeout(() => {
            timer = null;
            source.onended?.();
          }, delay);
        },
        stop() {
          if (timer !== null) clearTimeout(timer);
          timer = null;
        },
      };
      return source;
    }
  }
  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    writable: true,
    value: FakeAudioContext,
  });
  Object.defineProperty(window, "webkitAudioContext", {
    configurable: true,
    writable: true,
    value: FakeAudioContext,
  });
  const streamFor = () => {
    const track = new FakeTrack();
    return {
      getTracks: () => [track],
      getAudioTracks: () => [track],
    };
  };
  const mediaDevices = navigator.mediaDevices ?? ({} as MediaDevices);
  Object.defineProperty(mediaDevices, "getUserMedia", {
    configurable: true,
    value: async () => {
      const stream = streamFor();
      Object.assign(window, { liveStream: stream });
      return stream;
    },
  });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: mediaDevices });
}

test("live voice shares a scenario across speech, interruptions and touch, then releases the mic", async ({
  page,
  browserName,
}, info) => {
  // A long journey with a reconnect backoff; the 60 s default leaves no
  // room for slower engines.
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 840 });
  // Chromium runs the real Web Audio stack in headless CI; Firefox and WebKit
  // have no working audio backend there, so they get the synthetic one.
  await page.addInitScript(browserName === "chromium" ? installChromiumMic : installFakeAudio);
  let sessions = 0;
  let audio = "";
  let touched = "";
  let interruptConnection: () => void = () => {};
  await page.route("**/api/realtime*", async (route) => {
    if (route.request().method() === "POST") sessions++;
    await route.fulfill({
      json:
        route.request().method() === "GET"
          ? { available: true }
          : {
              token: "test",
              url: "wss://generativelanguage.googleapis.com/ws/test",
              expiresAt: Math.floor(Date.now() / 1000) + 60,
            },
    });
  });
  let emit: (message: unknown) => void = () => {
    throw Error("No session");
  };
  await page.routeWebSocket("wss://generativelanguage.googleapis.com/**", (ws) => {
    interruptConnection = () => void ws.close({ code: 1011, reason: "Temporary disconnect" });
    emit = (message) => ws.send(JSON.stringify(message));
    ws.onMessage((data) => {
      const msg = JSON.parse(data.toString());
      if (msg.setup) emit({ setupComplete: {} });
      if (msg.realtimeInput?.audio) audio = msg.realtimeInput.audio.mimeType;
      if (msg.realtimeInput?.text) touched = msg.realtimeInput.text;
    });
  });
  await page.goto("/");
  await openReady(page);
  test.skip(
    !(await page.evaluate(() => !!(navigator.mediaDevices && window.AudioContext))),
    "This browser build lacks Web Audio or media devices.",
  );
  await page.getByRole("button", { name: "Open voice comparison" }).click();
  const room = page.getByRole("dialog", { name: "Voice comparison" });
  await room.getByRole("button", { name: "Live conversation" }).click();
  await expect(room).toBeHidden();
  const bar = page.getByRole("region", { name: "Live voice" });
  const chat = page.locator("#comparison");
  await expect(bar.getByText(/Google Gemini/)).toBeVisible();
  expect(sessions).toBe(0);
  await bar.getByRole("button", { name: "Start live call" }).click();
  await expect(bar.getByRole("button", { name: "Mute", exact: true })).toBeVisible({
    timeout: 20000,
  });
  await expect.poll(() => audio).toBe("audio/pcm;rate=16000");
  const compare = (termMonths: number) =>
    emit({
      toolCall: {
        functionCalls: [
          {
            name: "compare",
            id: "call" + termMonths,
            args: { kind: "credit", principalZar: 50000, termMonths },
          },
        ],
      },
    });
  emit({
    serverContent: { inputTranscription: { text: "Compare personal loans", finished: true } },
  });
  compare(36);
  await expect(chat.getByText("Compare personal loans")).toBeVisible();
  await expect(chat.getByRole("heading", { name: /36 months/ })).toBeVisible({ timeout: 20000 });
  emit({
    serverContent: {
      outputTranscription: { text: "This loan has a fee" },
      modelTurn: {
        parts: [
          {
            inlineData: {
              mimeType: "audio/pcm;rate=24000",
              data: Buffer.alloc(240000).toString("base64"),
            },
          },
        ],
      },
    },
  });
  await expect(bar.getByText("AI speaking")).toBeVisible();
  emit({ serverContent: { interrupted: true } });
  await expect(bar.getByText("Listening…", { exact: true })).toBeVisible();
  await expect(chat.getByText("This loan has a fee")).toHaveCount(0);
  emit({ serverContent: { inputTranscription: { text: "Make it 48 months", finished: true } } });
  compare(48);
  await expect(chat.getByRole("heading", { name: /48 months/ })).toBeVisible();
  const latest = chat.getByRole("region", { name: "Live comparison" }).last();
  await latest.getByRole("button", { name: "Next balance" }).first().click();
  const sliders = latest.getByRole("slider");
  await expect(sliders.nth(1)).toHaveAttribute("aria-valuenow", "1");
  await latest.getByRole("button", { name: "Compare side by side" }).click();
  await latest.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("voice-widget.png"), animations: "disabled" });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await latest.getByRole("button", { name: "Expand comparison" }).click();
  const explorer = page.getByRole("dialog", { name: /48 months/ });
  await expect(explorer).toBeVisible();
  await expect(explorer.getByRole("button", { name: "End call" })).toBeVisible();
  emit({ serverContent: { turnComplete: true } });
  await explorer.getByRole("button", { name: "24 mo" }).click();
  const updated = page.getByRole("dialog", { name: /24 months/ });
  await expect(updated).toBeVisible();
  await updated.getByRole("button", { name: "Close", exact: true }).click();
  await expect(chat.getByRole("heading", { name: /24 months/ })).toBeVisible();
  await expect.poll(() => touched).toContain('"termMonths":24');
  const track = () =>
    page.evaluate(
      () =>
        (
          window as Window & typeof globalThis & { liveStream: MediaStream }
        ).liveStream.getAudioTracks()[0].readyState,
    );
  await bar.getByRole("button", { name: "Mute", exact: true }).click();
  await expect.poll(track).toBe("ended");
  touched = "";
  interruptConnection();
  await expect.poll(() => touched, { timeout: 12000 }).toContain("reconnected");
  await expect(bar.getByRole("button", { name: "Unmute" })).toBeEnabled();
  expect(await track()).toBe("ended");
  await bar.getByRole("button", { name: "Unmute" }).click();
  await expect.poll(track).toBe("live");
  await bar.getByRole("button", { name: "End call" }).click();
  await expect.poll(track).toBe("ended");
  await expect(bar).toBeHidden();
  await expect(page.getByText("Compare personal loans", { exact: true })).toBeVisible();
  await expect(page.getByText("Make it 48 months", { exact: true })).toBeVisible();
  await expect(page.getByText("This loan has a fee", { exact: true })).toBeVisible();
  const widgets = page.getByRole("region", { name: "Live comparison" });
  await expect(widgets).toHaveCount(3);
  await widgets.last().getByRole("button", { name: "60 mo" }).click();
  await expect(widgets).toHaveCount(4);
  await page.reload();
  await openReady(page);
  await expect(widgets).toHaveCount(4);
  await expect(widgets.last().getByRole("heading", { name: /60 months/ })).toBeVisible();
  expect(sessions).toBe(2);
  touched = "";
  await page.getByRole("button", { name: "Open voice comparison" }).click();
  await expect(room).toBeHidden();
  await expect(bar.getByRole("checkbox")).toBeChecked();
  expect(touched).toBe("");
  await bar.getByRole("button", { name: "Start live call" }).click();
  await expect.poll(() => touched).toContain('"termMonths":60');
  expect(touched).toContain("Make it 48 months");
  await expect(chat.getByRole("heading", { name: /60 months/ }).last()).toBeVisible();
  emit({
    serverContent: { inputTranscription: { text: "Can you explain that fee?", finished: true } },
  });
  await expect(chat.getByText("Can you explain that fee?")).toBeVisible();
  await bar.getByRole("button", { name: "End call" }).click();
  await expect(bar).toBeHidden();
  await expect(page.getByText("Can you explain that fee?", { exact: true })).toHaveCount(1);
  await expect(widgets).toHaveCount(4);
  await expect.poll(track).toBe("ended");
  touched = "";
  await page.getByRole("button", { name: "Open voice comparison" }).click();
  await expect(room).toBeHidden();
  await bar.getByRole("checkbox").uncheck();
  await bar.getByRole("button", { name: "Start live call" }).click();
  await expect.poll(track).toBe("live");
  await expect(chat.locator("[data-live-turns]")).toHaveCount(0);
  await bar.getByRole("button", { name: "End call" }).click();
  await expect.poll(track).toBe("ended");
  expect(touched).toBe("");
  await expect(widgets).toHaveCount(4);
});
