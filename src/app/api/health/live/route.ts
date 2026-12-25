/**
 * Process liveness probe: deliberately avoids touching SQLite, external APIs,
 * or disk so a brief write burst or WAL checkpoint never trips a container
 * restart loop. Use GET /api/health for deploy/readiness checks.
 */
export async function GET(): Promise<Response> {
  return Response.json(
    { ok: true, status: "alive" },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
