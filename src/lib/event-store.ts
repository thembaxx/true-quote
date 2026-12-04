import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { AppEvent } from "@/lib/events";

/** Local, append-only event log. A demo has no warehouse, and a JSONL file is honest. */
/** The log directory is overridable so checks run against a throwaway directory. */
const DIR = process.env.DATA_DIR ?? join(process.cwd(), ".data");
export const EVENTS_FILE = join(DIR, "events.jsonl");

export async function recordEvent(event: AppEvent): Promise<void> {
  await mkdir(DIR, { recursive: true });
  await appendFile(EVENTS_FILE, `${JSON.stringify(event)}\n`, "utf8");
}

export async function readEvents(): Promise<AppEvent[]> {
  try {
    const raw = await readFile(EVENTS_FILE, "utf8");
    return raw
      .split("\n")
      .flatMap((line) => {
        if (!line.trim()) return [];
        try {
          return [JSON.parse(line) as AppEvent];
        } catch {
          return [];
        }
      });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}
