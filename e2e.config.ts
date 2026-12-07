import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";

// e2e reads CI the same way: unset, '', '0', and 'false' mean a local run.
const ci = !["", "0", "false"].includes(process.env.CI?.trim().toLowerCase() ?? "");

// Windows cannot spawn the npm shim directly, so go through cmd.exe; Linux uses npm.
const npm = (script: string) =>
  process.platform === "win32"
    ? { executable: "cmd.exe", args: ["/c", "npm", "run", script] }
    : { executable: "npm", args: ["run", script] };

export default {
  targets: [
    {
      engine: web(),
      app: {
        url: "http://localhost:3000",
        // CI serves the production build (run `next build` before `e2e run`).
        command: ci
          ? { ...npm("start"), log: ".e2e/logs/app.log" }
          : { ...npm("dev"), reuseExisting: true, log: ".e2e/logs/app.log" },
      },
    },
  ],
} satisfies E2EConfig;
