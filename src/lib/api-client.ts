"use client";

export class ApiClientError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

interface ApiOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

/**
 * Thin fetch wrapper for the app's API routes.
 * On 401 SESSION_EXPIRED it broadcasts `session-expired` so the
 * SessionProvider can log the user out gracefully.
 */
export async function api<T = Record<string, unknown>>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const res = await fetch(path, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (!res.ok) {
    if (res.status === 401 && data.code === "SESSION_EXPIRED") {
      window.dispatchEvent(new CustomEvent("session-expired"));
    }
    throw new ApiClientError(
      typeof data.error === "string" ? data.error : "Something went wrong. Please try again.",
      res.status,
      typeof data.code === "string" ? data.code : undefined
    );
  }

  return data as T;
}
