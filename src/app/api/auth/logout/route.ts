import { cookies } from "next/headers";
import { assertSameOrigin, destroySession, SESSION_COOKIE } from "@/lib/auth";
import { handleApiError, ok } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token) await destroySession(token);
    store.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
    return ok({ success: true });
  } catch (e) {
    return handleApiError(e);
  }
}
