/**
 * Reader-facing projection of IMPOSSIBLE.md. The markdown list and its JSON
 * block stay the single source of truth (enforced by `pnpm check:impossible`);
 * this parser only reshapes them for the `/limits` page.
 */
export interface LimitEntry {
  id: string;
  title: string;
  status: "resolved" | "blocked";
  prose: string[];
}

export function parseImpossible(markdown: string): LimitEntry[] {
  const block = markdown.match(/<!-- impossible-list -->\s*```json\s*([\s\S]*?)```/);
  if (!block) return [];
  let listed: { id: string; status: string; title: string }[] = [];
  try {
    listed = JSON.parse(block[1]) as { id: string; status: string; title: string }[];
  } catch {
    return [];
  }
  const sections = new Map<string, { title: string; prose: string[] }>();
  const lines = markdown.split(/\r?\n/);
  let current: { id: string; title: string; prose: string[] } | null = null;
  for (const line of lines) {
    const heading = /^## (.+?)\s*\{#([a-z0-9-]+)\}\s*$/.exec(line);
    if (heading) {
      current = { id: heading[2], title: heading[1].trim(), prose: [] };
      sections.set(current.id, current);
      continue;
    }
    if (line.startsWith("## ")) {
      current = null;
      continue;
    }
    if (!current) continue;
    if (!line.trim() || line.startsWith("<!--") || line.startsWith("```")) continue;
    const cleaned = line
      .replace(/^[-*]\s+/, "")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .trim();
    if (cleaned) current.prose.push(cleaned);
  }
  return listed.map((entry) => ({
    id: entry.id,
    title: entry.title,
    status: entry.status === "resolved" ? "resolved" : "blocked",
    prose: sections.get(entry.id)?.prose ?? [],
  }));
}

export const limitExplanations: Record<string, string> = {
  "network-list":
    "The tables do not include a current hospital network list. Confirm the hospital and procedure with your scheme before admission.",
  "cross-category-rank":
    "Medical aid, car cover and loans cover different needs. Compare options within each category, then review how they fit your budget.",
  "household-year":
    "Compare the combined cost of medical aid, cover and a loan using your household details.",
  "plan-year":
    "Compare premiums and estimated out-of-pocket costs using the care you expect over a year.",
  "live-rate-card":
    "Open the source on a medical comparison to see the published rate table and its effective date.",
};
