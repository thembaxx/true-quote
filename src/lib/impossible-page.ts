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
