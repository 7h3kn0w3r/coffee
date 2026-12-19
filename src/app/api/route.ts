import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api — service health check.
 * Reports the running service and the current server time so an operator (or a
 * monitoring probe) can tell the API apart from a stale cached page.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "7h3kn0w3r-coffee-api",
      version: "1.0.0",
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
