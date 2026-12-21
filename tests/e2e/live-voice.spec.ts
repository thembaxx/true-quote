import { test, expect } from "@playwright/test";
import { openReady } from "./open-ready";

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

test("live voice shares a scenario across speech, interruptions and touch, then releases the mic", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await page.addInitScript(() => {
    if (!navigator.mediaDevices || !window.AudioContext) return;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        const stream = new AudioContext().createMediaStreamDestination().stream;
        Object.assign(window, { liveStream: stream });
        return stream;
      },
    });
  });
  let sessions = 0;
  let audio = "";
  let touched = "";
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
  emit({ serverContent: { turnComplete: true } });
  await chat.getByRole("button", { name: "24 mo" }).last().click();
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
  expect(sessions).toBe(1);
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
