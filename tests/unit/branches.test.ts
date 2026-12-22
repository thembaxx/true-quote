// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import {
  archives,
  consumeBranchTransition,
  peekBranchTransition,
  restoreTree,
  removeTree,
  readBranches,
  rememberProfile,
  switchBranch,
} from "@/lib/branches";
import { calendarFile, partnerBrief } from "@/lib/partner";
import { quoteAmounts } from "@/lib/import-quote";

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
function seed() {
  const history = [
    { role: "user", id: "ask" },
    { role: "assistant", id: "first" },
    { role: "user", id: "change" },
    { role: "assistant", id: "second" },
  ];
  sessionStorage.setItem("truequote.messages.root", JSON.stringify(history));
  sessionStorage.setItem("truequote.chat", "root");
  sessionStorage.setItem("truequote.profile", "earlier");
  rememberProfile("root", "first");
  sessionStorage.setItem("truequote.profile", "later");
  sessionStorage.setItem("truequote.composer", "unsent draft");
  sessionStorage.setItem("truequote.intake.root.first", "submitted");
  sessionStorage.setItem("truequote.gp.root.first", "scenarios");
  return history;
}
it("isolates the history, profile, intake and drafts of a fork", () => {
  const messages = seed();
  sessionStorage.setItem("truequote.canvas.root.first.trials", "first trial");
  sessionStorage.setItem("truequote.canvas.root.second.trials", "later trial");
  switchBranch("root", "child", null, { after: "first", name: "First" });
  expect(JSON.parse(sessionStorage.getItem("truequote.messages.child")!)).toEqual(
    messages.slice(0, 2),
  );
  expect(sessionStorage.getItem("truequote.canvas.child.first.trials")).toBe("first trial");
  expect(sessionStorage.getItem("truequote.canvas.child.second.trials")).toBeNull();
  expect(sessionStorage.getItem("truequote.profile")).toBe("earlier");
  expect(sessionStorage.getItem("truequote.intake.child.first")).toBeNull();
  expect(sessionStorage.getItem("truequote.gp.child.first")).toBe("scenarios");
  expect(sessionStorage.getItem("truequote.composer")).toBeNull();
  sessionStorage.setItem("truequote.composer", "new");
  switchBranch("child", "root", null);
  expect(sessionStorage.getItem("truequote.composer")).toBe("unsent draft");
  expect(sessionStorage.getItem("truequote.profile")).toBe("later");
  switchBranch("root", "child", null);
  expect(sessionStorage.getItem("truequote.composer")).toBe("new");
  switchBranch("child", "leaf", null, { after: "first", name: "Third" });
  expect(readBranches("leaf").at(-1)?.origins.first).toBe("root");
});
it("rejects a missing turn without touching the active chat", () => {
  seed();
  expect(() =>
    switchBranch("root", "child", null, { after: "missing", name: "Invalid" }),
  ).toThrow();
  expect(sessionStorage.getItem("truequote.chat")).toBe("root");
  expect(sessionStorage.getItem("truequote.composer")).toBe("unsent draft");
});
it("extracts only labelled amounts, including decimal commas", () => {
  expect(
    quoteAmounts("ID 12345 Monthly premium: R1 234,56\nExcess,ZAR 2,000.50\nBalance R500"),
  ).toEqual([
    { label: "monthly premium", amount: "1234.56" },
    { label: "excess", amount: "2000.50" },
  ]);
});
it("limits partner copy to the selected comparison fields", () => {
  const text = partnerBrief(
    [
      {
        category: "medical",
        productId: "private-id",
        provider: "Example",
        name: "Sample",
        monthlyZar: 1500,
        savedAt: 12345,
        finePrintCatch: "Check terms",
        evidence: { kind: "turn", turnId: "secret-turn" },
      },
    ],
    "",
  );
  expect(text).not.toMatch(/private-id|secret-turn/);
  expect(text.indexOf("Check terms")).toBeLessThan(text.indexOf("a month"));
});
it("creates a calendar reminder for the selected day", () => {
  expect(calendarFile("2027-01-01", new Date(0), "id")).toContain(
    "DTSTART;VALUE=DATE:20270101\r\n",
  );
  expect(() => calendarFile("2027-02-29", new Date(0), "id")).toThrow();
});

it("restores the full tree and GP scenarios in a fresh session without the callback draft", () => {
  seed();
  sessionStorage.setItem("truequote.lock.test", "private");
  switchBranch("root", "child", null, { after: "first", name: "First" });
  sessionStorage.clear();
  const [copy] = archives();
  expect(JSON.stringify(copy)).not.toContain("private");
  sessionStorage.setItem("truequote.review.root.first", "removed note");
  restoreTree(copy);
  expect(sessionStorage.getItem("truequote.review.root.first")).toBeNull();
  expect(sessionStorage.getItem("truequote.chat")).toBe("child");
  expect(sessionStorage.getItem("truequote.gp.child.first")).toBe("scenarios");
  expect(readBranches("child")).toHaveLength(2);
  switchBranch("child", "root", null);
  expect(sessionStorage.getItem("truequote.profile")).toBe("later");
  removeTree(copy.root);
  expect(archives()).toEqual([]);
});

it("keeps shared-device work in the tab and refuses a newer tree from another tab", async () => {
  const { TAB_ONLY, keepTree } = await import("@/lib/branches");
  seed();
  sessionStorage.setItem(TAB_ONLY, "1");
  switchBranch("root", "child", null, { after: "first", name: "Private" });
  expect(archives()).toHaveLength(0);
  sessionStorage.removeItem(TAB_ONLY);
  expect(keepTree(true)).toBe(true);
  const [copy] = archives();
  localStorage.setItem("truequote.library.root", JSON.stringify({ ...copy, at: copy.at + 1 }));
  expect(keepTree(true)).toBe(false);
  expect(() => restoreTree(copy)).toThrow();
  expect(archives()[0].at).toBe(copy.at + 1);
});

it("opens legacy comparisons but rejects unsupported versions without changing the active branch", () => {
  seed();
  switchBranch("root", "fork", null, { after: "first", name: "Fork" });
  const a = archives()[0];
  expect(a.version).toBe(1);
  expect(() => restoreTree({ ...a, version: 2 })).toThrow("Unsupported");
  expect(sessionStorage.getItem("truequote.chat")).toBe("fork");
  expect(() => restoreTree({ ...a, version: undefined })).not.toThrow();
});

it("records directional branch transitions and clears them on consume or restore", () => {
  seed();
  switchBranch("root", "option-a", null, { after: "first", name: "Option A" });
  expect(peekBranchTransition()).toMatchObject({
    direction: "fork",
    fromId: "root",
    toId: "option-a",
    fromName: "Original",
    toName: "Option A",
  });
  expect(consumeBranchTransition()?.direction).toBe("fork");
  expect(consumeBranchTransition()).toBeNull();

  switchBranch("option-a", "root", null);
  expect(consumeBranchTransition()).toMatchObject({
    direction: "back",
    fromId: "option-a",
    toId: "root",
  });

  switchBranch("root", "option-b", null, { after: "first", name: "Option B" });
  expect(consumeBranchTransition()?.direction).toBe("fork");

  switchBranch("option-b", "option-a", null);
  expect(consumeBranchTransition()).toMatchObject({
    direction: "sibling-prev",
    fromId: "option-b",
    toId: "option-a",
  });

  switchBranch("option-a", "option-b", null);
  expect(consumeBranchTransition()).toMatchObject({
    direction: "sibling-next",
    fromId: "option-a",
    toId: "option-b",
  });

  switchBranch("option-b", "root", null);
  expect(consumeBranchTransition()?.direction).toBe("back");

  switchBranch("root", "option-a", null);
  expect(consumeBranchTransition()).toMatchObject({
    direction: "forward",
    fromId: "root",
    toId: "option-a",
  });

  switchBranch("option-a", "root", null);
  expect(peekBranchTransition()?.direction).toBe("back");
  const [copy] = archives();
  restoreTree(copy);
  expect(peekBranchTransition()).toBeNull();
});

