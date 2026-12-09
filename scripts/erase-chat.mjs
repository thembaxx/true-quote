// Operator erasure: removes one chat's journal files, turn records,
// decisions and events from the store, for a POPIA deletion request.
// Run with `pnpm erase:chat <chatId>` where <chatId> is the comparison id
// from the person's tab (truequote.chat in session storage). Prints what
// was removed; an unseen id erases as zeros.

import "./lib/alias-hooks.mjs";
import { pathToFileURL } from "node:url";

const { eraseChat } = await import("../src/lib/erasure.ts");
const { closeStore } = await import("../src/lib/db.ts");

export async function run() {
  const chatId = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
  if (!chatId || !/^[A-Za-z0-9_-]{1,64}$/.test(chatId)) {
    console.error("usage: pnpm erase:chat <chatId>");
    return { failed: 1, total: 1 };
  }
  try {
    const result = await eraseChat(chatId);
    console.log(
      `erased ${result.chatId}: ${result.turns} turn(s), ${result.decisions} decision row(s), ${result.events} event(s), ${result.files} journal file(s)`,
    );
    return { failed: 0, total: 1 };
  } finally {
    closeStore();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
