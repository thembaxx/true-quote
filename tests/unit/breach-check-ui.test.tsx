// @vitest-environment jsdom
// The breach-check surface: it leads with the finding, names the source, and
// never sends the password anywhere.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BreachCheck } from "@/components/BreachCheck";
import { passwordHash } from "@/lib/breach-check";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubBreachPost(body: unknown) {
  const fetchMock = vi.fn(
    async (_url: unknown, _init?: { body?: string }) =>
      new Response(JSON.stringify(body), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("BreachCheck", () => {
  it("leads with the breach count and lists the services", async () => {
    stubBreachPost({
      kind: "email",
      lookup: {
        status: "breached",
        source: "xposedornot",
        namesOnly: false,
        breaches: [
          { name: "LinkedIn", date: "2021", exposedData: ["Email addresses", "Passwords"] },
          { name: "Canva", date: "2019", exposedData: ["Email addresses"] },
        ],
      },
    });
    render(<BreachCheck />);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "person@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Check email/ }));

    await waitFor(() => expect(screen.getByText("Found in 2 breaches.")).toBeTruthy());
    expect(screen.getByText("LinkedIn")).toBeTruthy();
    expect(screen.getByText("Canva")).toBeTruthy();
    expect(screen.getByText(/Data exposed: Email addresses, Passwords\./)).toBeTruthy();
  });

  it("says clean without claiming the account is safe", async () => {
    stubBreachPost({ kind: "email", lookup: { status: "clean", source: "leakcheck" } });
    render(<BreachCheck />);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "person@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Check email/ }));

    await waitFor(() =>
      expect(screen.getByText("No breach record found for this address.")).toBeTruthy(),
    );
    expect(screen.getByText(/not proof nothing has ever leaked/)).toBeTruthy();
    expect(screen.getByText(/Checked with LeakCheck/)).toBeTruthy();
  });

  it("shows the unavailable reason rather than an empty result", async () => {
    stubBreachPost({
      kind: "email",
      lookup: { status: "unavailable", reason: "Both breach lookup services are busy." },
    });
    render(<BreachCheck />);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "person@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Check email/ }));

    await waitFor(() =>
      expect(screen.getByText("Both breach lookup services are busy.")).toBeTruthy(),
    );
  });

  it("sends only the hash prefix and never the password", async () => {
    const fetchMock = stubBreachPost({
      kind: "password",
      result: { status: "exposed", count: 35434 },
    });
    render(<BreachCheck />);
    fireEvent.change(screen.getByLabelText("Password to check"), {
      target: { value: "hunter2" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Check password/ }));

    await waitFor(() =>
      expect(screen.getByText("This password has appeared in breaches.")).toBeTruthy(),
    );
    const sent = String(fetchMock.mock.calls[0]?.[1]?.body ?? "");
    expect(sent).not.toContain("hunter2");
    const expected = await passwordHash("hunter2");
    expect(sent).toContain(expected!.slice(0, 5));
    expect(sent.length).toBeLessThan(80);
    // The field is cleared once the answer arrives.
    expect((screen.getByLabelText("Password to check") as HTMLInputElement).value).toBe("");
  });

  it("states the exposure count plainly", async () => {
    stubBreachPost({ kind: "password", result: { status: "exposed", count: 1579385 } });
    render(<BreachCheck />);
    fireEvent.change(screen.getByLabelText("Password to check"), {
      target: { value: "test" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Check password/ }));

    await waitFor(() => expect(screen.getByText(/Seen 1\s?579\s?385 times/)).toBeTruthy());
  });
});
