import { test, expect, type Page } from "@playwright/test";
import { openReady } from "./open-ready";

// The production build registers a service worker for the offline page. A
// request it controls bypasses page.route in WebKit, so the realtime token
// POST reached the real server (503 without a key) instead of the fixture and
// the call never started. The live call needs no offline page.
test.use({ serviceWorkers: "block" });

/**
 * Headless Firefox and WebKit can expose AudioContext and mediaDevices yet
 * never run a capture graph: the SDK's ScriptProcessorNode gets no frames, so
 * the call connects and then sends no audio. Probe the graph the SDK builds
 * (a 16 kHz AudioContext over a MediaStreamDestination) instead of trusting
 * feature detection. Call it after the page has been interacted with, so an
 * autoplay-gated context is allowed to run.
 */
async function canRouteAudio(page: Page) {
  return page.evaluate(async () => {
    if (!navigator.mediaDevices || !window.AudioContext) return false;
    const contexts: AudioContext[] = [];
    try {
      const mic = new AudioContext();
      contexts.push(mic);
      const stream = mic.createMediaStreamDestination().stream;
      const capture = new AudioContext({ sampleRate: 16000 });
      contexts.push(capture);
      const source = capture.createMediaStreamSource(stream);
      const processor = capture.createScriptProcessor(1024, 1, 1);
      const heard = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), 5000);
        processor.onaudioprocess = () => {
          clearTimeout(timer);
          resolve(true);
        };
        source.connect(processor);
        processor.connect(capture.destination);
        void capture.resume();
      });
      processor.onaudioprocess = null;
      source.disconnect();
      processor.disconnect();
      return heard;
    } catch {
      return false;
    } finally {
      for (const ctx of contexts) void ctx.close().catch(() => {});
    }
  });
}

/**
 * Whether this browser can actually play audio. The SDK only reports the
 * model as speaking while its playback AudioContext is "running"
 * (`setPlaying(ctx.state === "running")`). Headless Firefox on a CI runner
 * with no audio output device exposes and resumes AudioContext yet keeps it
 * suspended, so nothing is played and the bar honestly offers "Resume
 * audio" instead of claiming "AI speaking". Probe the context the SDK
 * builds (24 kHz playback rate, resumed as a user gesture) so the call
 * assertions match what the browser can do. Call after a click, like
 * canRouteAudio.
 */
async function canPlayAudio(page: Page) {
  return page.evaluate(async () => {
    if (typeof window.AudioContext !== "function") return false;
    const context = new AudioContext({ sampleRate: 24000 });
    try {
      // An output-less context may never settle resume(); wait a beat instead.
      await Promise.race([
        context.resume().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 1000)),
      ]);
      return context.state === "running";
    } catch {
      return false;
    } finally {
      void context.close().catch(() => {});
    }
  });
}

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
  await page.goto("/app");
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
  await page.goto("/app");
  await openReady(page);
  await expect(page.getByRole("button", { name: "Open voice comparison" })).toHaveCount(0);
  await expect(page.getByLabel("What are you comparing?")).toBeEditable();
});

test("live voice handles a call or keeps typing available without Web Audio", async ({
  page,
  browserName,
}, info) => {
  // Two live sessions, a reconnect and a reload of four live widgets: on a
  // non-Chromium engine that can route audio this overruns the 60s default.
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 840 });
  await page.addInitScript(() => {
    // WebKit runs init scripts before it attaches navigator.mediaDevices,
    // MediaDevices and window.AudioContext, so installing the stub cannot be
    // gated on them here; the stream is built only when the call asks for the
    // mic. Patching the prototype as well as shadowing the navigator property
    // keeps the stub in place when WebKit attaches its media stack later (the
    // real getUserMedia finds no microphone in CI and the call ends with
    // "Allow microphone access").
    const mediaDevices = {
      getUserMedia: async () => {
        const context = new AudioContext();
        void context.resume().catch(() => {});
        const destination = context.createMediaStreamDestination();
        const tone = context.createOscillator();
        tone.connect(destination);
        tone.start();
        const stream = destination.stream;
        // Keep the context and tone alive: a collected context ends its track.
        Object.assign(window, { liveStream: stream, liveMicContext: context });
        const state = window as Window & { liveMicCalls?: number };
        state.liveMicCalls = (state.liveMicCalls ?? 0) + 1;
        return stream;
      },
    };
    const getUserMedia = mediaDevices.getUserMedia;
    const install = () => {
      const proto = window.MediaDevices?.prototype;
      if (proto) {
        try {
          Object.defineProperty(proto, "getUserMedia", {
            configurable: true,
            writable: true,
            value: getUserMedia,
          });
        } catch {
          /* The browser owns this prototype. */
        }
      }
      try {
        Object.defineProperty(navigator, "mediaDevices", {
          configurable: true,
          get: () => mediaDevices,
        });
      } catch {
        /* The browser owns this property. */
      }
    };
    install();
    if (!window.MediaDevices) {
      const timer = setInterval(() => {
        install();
        if (window.MediaDevices) clearInterval(timer);
      }, 10);
      setTimeout(() => clearInterval(timer), 5000);
    }
  });
  let sessions = 0;
  // Chromium always runs the whole call; other engines are probed below.
  let playsAudio = browserName === "chromium";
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
  await page.goto("/app");
  await openReady(page);
  // Chromium always runs the whole call. A non-Chromium engine whose Web Audio
  // graph never delivers a frame cannot run it at all, and would wait on a mic
  // that never speaks. A click first: browsers gate an AudioContext on user
  // activation, and the probe builds one to see whether this build delivers.
  if (browserName !== "chromium") {
    if (!(await page.evaluate(() => typeof window.AudioContext === "function"))) {
      info.annotations.push({
        type: "unsupported-audio",
        description: "No Web Audio API. Verify the text path without opening a realtime session.",
      });
      const draft = page.getByLabel("What are you comparing?");
      await draft.fill("Compare personal loans");
      await expect(draft).toHaveValue("Compare personal loans");
      await expect(page.getByRole("button", { name: "Send and compare" })).toBeEnabled();
      await expect(page.getByRole("button", { name: "Start live call" })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "Live voice" })).toHaveCount(0);
      expect(sessions).toBe(0);
      expect(
        await page.evaluate(() => (window as Window & { liveMicCalls?: number }).liveMicCalls ?? 0),
      ).toBe(0);
      return;
    }
    await page.locator("#intent").click();
    if (!(await canRouteAudio(page))) {
      info.annotations.push({
        type: "audio-fixture",
        description: "Headless capture graph produced no frames. Inject one PCM input per capture.",
      });
      // Supply the missing input at the browser boundary. Leave SDK encoding,
      // transport, mute, reconnect and real MediaStreamTrack cleanup intact.
      await page.evaluate(() => {
        const original = AudioContext.prototype.createScriptProcessor;
        AudioContext.prototype.createScriptProcessor = function (...args) {
          const node = original.apply(this, args);
          const buffer = this.createBuffer(1, node.bufferSize, this.sampleRate);
          buffer.getChannelData(0).fill(0.125);
          queueMicrotask(() => {
            const event = new Event("audioprocess");
            Object.defineProperty(event, "inputBuffer", { value: buffer });
            node.dispatchEvent(event);
          });
          return node;
        };
      });
    }
    playsAudio = await canPlayAudio(page);
  }
  await page.getByRole("button", { name: "Composer options" }).click();
  await page.getByRole("button", { name: "Open voice comparison" }).click();
  const room = page.getByRole("dialog", { name: "Voice comparison" });
  await room.getByRole("button", { name: "Live conversation" }).click();
  await expect(room).toBeHidden();
  const bar = page.getByRole("region", { name: "Live voice" });
  const chat = page.locator("#comparison");
  await expect(bar.getByText(/Google Gemini/)).toBeVisible();
  expect(sessions).toBe(0);
  await bar.getByRole("button", { name: "Start live call" }).click();
  const mute = bar.getByRole("button", { name: "Mute", exact: true });
  await expect(mute)
    .toBeVisible({ timeout: 20000 })
    .catch(async (error: unknown) => {
      // Name the state the call ended in, so a failing CI run explains itself.
      const state = await page.evaluate(() => {
        const w = window as Window & {
          liveMicCalls?: number;
          liveStream?: MediaStream;
        };
        return {
          micCalls: w.liveMicCalls ?? 0,
          tracks: w.liveStream?.getAudioTracks().map((t) => `${t.readyState}/${t.muted}`) ?? [],
          audioContext: typeof window.AudioContext,
        };
      });
      throw new Error(
        `${error instanceof Error ? error.message : String(error)}\n` +
          `bar: ${(await bar.innerText()).replace(/\n/g, " | ")}\nstate: ${JSON.stringify(state)}`,
      );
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
  if (playsAudio) {
    await expect(bar.getByText("AI speaking")).toBeVisible();
  } else {
    info.annotations.push({
      type: "no-audio-output",
      description: "Playback context never reaches running. The bar must offer Resume audio.",
    });
    // No audio left the browser, so the bar must not claim the model speaks.
    await expect(bar.getByRole("button", { name: "Resume audio" })).toBeVisible();
    await expect(bar.getByText("AI speaking")).toHaveCount(0);
  }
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
  await page.getByRole("button", { name: "Composer options" }).click();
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
  await page.getByRole("button", { name: "Composer options" }).click();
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
