/** Reads a short message from a failed request, using the server's wording when it sends one. */
export function friendlyError(error: unknown): string {
  const candidate = error as { message?: unknown; responseBody?: unknown } | null;
  const parts = [candidate?.responseBody, candidate?.message];

  for (const raw of parts) {
    if (typeof raw !== "string" || raw.trim() === "") continue;
    try {
      const parsed = JSON.parse(raw) as { error?: unknown };
      if (typeof parsed.error === "string" && parsed.error.trim() !== "") {
        return parsed.error.trim();
      }
    } catch {
      continue;
    }
  }
  return "Something went wrong while comparing. Please try again.";
}
