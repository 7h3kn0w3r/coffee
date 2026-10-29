import { db } from "@/lib/db";
import {
  assertSameOrigin,
  createSession,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { loginSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = await req.json().catch(() => ({}));
    const input = loginSchema.parse(body);

    const profile = await db.profile.findUnique({ where: { email: input.email } });
    if (!profile || !verifyPassword(input.password, profile.passwordHash)) {
      return fail(401, "Incorrect email or password.");
    }
    if (!profile.isActive) {
      return fail(403, "This account has been deactivated. Please contact the shop.");
    }

    const { token, expiresAt } = await createSession(profile.id);
    await setSessionCookie(token, expiresAt);

    return ok({
      user: {
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        role: profile.role,
        isActive: profile.isActive,
        createdAt: profile.createdAt.toISOString(),
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}
