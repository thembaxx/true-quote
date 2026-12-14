import { test as base, describe } from "@e2e-dev/web";
import { expect } from "e2e";

const test = base.extend<{ room: { host: string; guest: string } }>({
  room: async ({ request }, provide) => {
    const response = await request.post("/api/partners", {
      json: {
        action: "start",
        offers: [
          {
            name: "Fixture",
            provider: "Test",
            monthlyZar: 100,
            savedAt: 1,
            finePrintCatch: "Review charges",
          },
        ],
      },
    });
    const room = (await response.json()) as { host: string; guest: string };
    try {
      await provide(room);
    } finally {
      await request.post("/api/partners", { json: { action: "end", key: room.host } });
    }
  },
});
describe("Live review", () => {
  test("a guest sees a matching host vote without reloading", async ({
    app,
    browser,
    screen,
    request,
    room,
  }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open("/partner#" + room.guest);
    await screen.getByRole("button", "Pick this").click();
    await screen.getByRole("button", "Your pick").waitFor();
    await request.post("/api/partners", {
      json: { action: "vote", key: room.host, priority: "Lower monthly payment", pick: 0 },
    });
    await expect(screen.getByText(/You both picked Fixture/)).toBeVisible();
  });
});
