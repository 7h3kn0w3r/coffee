import { cookies } from "next/headers";
import { db } from "@/lib/db";
import {
  SESSION_COOKIE,
  assertSameOrigin,
  hashPassword,
  requireUser,
  verifyPassword,
} from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { changePasswordSchema } from "@/lib/validators";

/**
 * POST /api/auth/password — change the signed-in user's own password.
 * Every other session for this account is destroyed; the current one survives.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();

    const budget = rateLimit(clientKey(req, "password"), 5, 5 * 60 * 1000);
    if (!budget.allowed) {
      return fail(429, "Too many password changes. Try again in a few minutes.", "RATE_LIMITED");
    }

    const body = await req.json().catch(() => ({}));
    const input = changePasswordSchema.parse(body);

    const profile = await db.profile.findUnique({ where: { id: user.id } });
    if (!profile) return fail(404, "Account not found.");
    if (!verifyPassword(input.currentPassword, profile.passwordHash)) {
      return fail(401, "Your current password is not correct.");
    }

    await db.profile.update({
      where: { id: profile.id },
      data: { passwordHash: hashPassword(input.newPassword) },
    });

    const store = await cookies();
    const currentToken = store.get(SESSION_COOKIE)?.value;
    await db.session.deleteMany({
      where: { userId: profile.id, ...(currentToken ? { token: { not: currentToken } } : {}) },
    });

    return ok({ success: true });
  } catch (e) {
    return handleApiError(e);
  }
}
