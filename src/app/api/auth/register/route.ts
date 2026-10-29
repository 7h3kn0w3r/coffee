import { db } from "@/lib/db";
import {
  assertSameOrigin,
  createSession,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { registerSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = await req.json().catch(() => ({}));
    const input = registerSchema.parse(body);

    const existing = await db.profile.findUnique({ where: { email: input.email } });
    if (existing) {
      return fail(409, "An account with this email already exists. Try signing in instead.");
    }

    // Registration ALWAYS creates a customer — roles are assigned by admins only.
    const profile = await db.profile.create({
      data: {
        email: input.email,
        fullName: input.fullName,
        passwordHash: hashPassword(input.password),
        role: "customer",
      },
    });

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
