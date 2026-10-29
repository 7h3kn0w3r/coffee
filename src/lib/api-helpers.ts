import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "@/lib/auth";
import { firstZodMessage } from "@/lib/validators";

export function ok(data: Record<string, unknown> = {}) {
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}

export function fail(status: number, message: string, code?: string) {
  return NextResponse.json({ error: message, code }, { status });
}

export function handleApiError(e: unknown) {
  if (e instanceof ApiError) return fail(e.status, e.message, e.code);
  if (e instanceof ZodError) return fail(400, firstZodMessage(e));
  console.error("[api] unexpected error:", e);
  return fail(500, "Something went wrong on our side. Please try again.");
}
