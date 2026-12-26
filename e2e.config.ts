import type { E2EConfig, TestFilter } from "e2e";
import { web } from "@e2e-dev/web";

// Local fast tier only: one Chromium, deterministic tests, no model. The
// cross-browser gate is the Playwright matrix in CI (.github/workflows/ci.yml);
// this suite exists so the agent/human loop gets browser evidence in seconds
// instead of minutes. See README "What the checks prove".

// e2e reads CI the same way: unset, '', '0', and 'false' mean a local run.
const ci = !["", "0", "false"].includes(process.env.CI?.trim().toLowerCase() ?? "");

// Path prefixes (from the repo root) mapped to the test tags they can reach,
// for `e2e run --changed-since <ref>`. Anything unmapped keeps every test, so
// a surprising change runs the whole desk file rather than skipping it.
const AREAS: Readonly<Record<string, readonly string[]>> = {
  "src/app/app/page.tsx": ["desk", "followup", "cards", "saved"],
  "src/app/globals.css": ["desk", "followup", "cards", "saved", "help", "privacy"],
  "src/app/help/": ["help"],
  "src/app/privacy/": ["privacy"],
  "src/components/cards/": ["cards"],
  "src/components/IntentBar": ["followup", "desk"],
  "src/components/EmptyState": ["desk"],
  "src/components/NewChatSuggestions": ["desk"],
  "src/lib/entry-data": ["desk"],
  "src/components/OnboardingFlow": ["desk"],
  "src/components/AssistantReply.tsx": ["cards", "saved", "followup", "desk"],
  "src/components/CompareSavedSheet": ["saved"],
  "src/lib/saved-quotes": ["saved"],
  "src/lib/saved-checks": ["saved", "followup"],
};
/** Every tag an area reaches; a test without one always runs. */
const AREA_TAGS: ReadonlySet<string> = new Set(Object.values(AREAS).flat());

const areas: TestFilter = {
  name: "areas",
  filter(tests, { changes }) {
    const reached = new Set<string>();
    let unmapped: string | undefined;
    for (const file of changes.files) {
      const area = Object.keys(AREAS).find((prefix) => file.startsWith(prefix));
      if (area === undefined) unmapped = file;
      else for (const tag of AREAS[area] ?? []) reached.add(tag);
    }
    const exclude: Record<string, string> = {};
    const relevance: Record<string, number> = {};
    for (const test of tests) {
      const tags = test.tags.filter((tag) => AREA_TAGS.has(tag));
      if (tags.some((tag) => reached.has(tag))) relevance[test.id] = 1;
      else if (tags.length > 0 && unmapped === undefined)
        exclude[test.id] = "the change reaches none of its areas";
    }
    if (unmapped === undefined) return { exclude, relevance };
    return { exclude, relevance, note: `${unmapped} is in no area, so areas leaves nothing out` };
  },
};

// Windows spawns .cmd shims only through cmd (Node refuses .cmd directly),
// so pnpm goes via `cmd /c` there; every other platform spawns it directly.
const pnpmCommand = (script: string) =>
  process.platform === "win32"
    ? { executable: "cmd", args: ["/c", "pnpm", "run", script] }
    : { executable: "pnpm", args: ["run", script] };

export default {
  targets: [
    {
      engine: web(),
      app: {
        url: `http://localhost:${process.env.PORT ?? "3000"}`,
        // Next.js: the dev server here, or one you already started on that port.
        // CI serves the production build: run `pnpm build` before `e2e run`.
        command: ci
          ? {
              ...pnpmCommand("start"),
              args:
                process.platform === "win32"
                  ? ["/c", "pnpm", "exec", "next", "start", "-p", process.env.PORT ?? "3000"]
                  : ["exec", "next", "start", "-p", process.env.PORT ?? "3000"],
              log: ".e2e/logs/app.log",
            }
          : {
              ...pnpmCommand("dev"),
              // The package script pins port 3000. Forward an explicit PORT
              // for a worktree or another app already using that port.
              args: [
                ...(process.platform === "win32" ? ["/c", "pnpm"] : []),
                "exec",
                "next",
                "dev",
                "-p",
                process.env.PORT ?? "3000",
                "-H",
                "0.0.0.0",
              ],
              reuseExisting: true,
              startupTimeout: 120_000,
              log: ".e2e/logs/app.log",
            },
      },
    },
  ],
  // Tests are context-isolated and seed their own storage, so a file's tests
  // can run on separate workers instead of one after another.
  fullyParallel: true,
  // Matches the Playwright config's expect timeout on a cold dev server.
  assertionTimeout: 10_000,
  filters: [areas],
} satisfies E2EConfig;
