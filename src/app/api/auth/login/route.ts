import { db } from "@/lib/db";
import {
  assertSameOrigin,
  createSession,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { clientKey, rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validators";

/** Per-IP budget: 10 attempts per 5 minutes. */
const IP_LIMIT = 10;
/** Per-account budget: 5 attempts per 5 minutes, even from different IPs. */
const ACCOUNT_LIMIT = 5;
const WINDOW_MS = 5 * 60 * 1000;

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = await req.json().catch(() => ({}));
    const input = loginSchema.parse(body);

    // Throttle before touching the database: stops password spraying and keeps
    // a flood of attempts from turning into a flood of queries.
    const ipKey = clientKey(req, "login:ip");
    const accountKey = `login:account:${input.email}`;
    const ipBudget = rateLimit(ipKey, IP_LIMIT, WINDOW_MS);
    const accountBudget = rateLimit(accountKey, ACCOUNT_LIMIT, WINDOW_MS);

    if (!ipBudget.allowed || !accountBudget.allowed) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil(Math.max(ipBudget.retryAfterMs, accountBudget.retryAfterMs) / 1000)
      );
      return fail(
        429,
        `Too many sign-in attempts. Try again in ${retryAfterSec} seconds.`,
        "RATE_LIMITED"
      );
    }

    const profile = await db.profile.findUnique({ where: { email: input.email } });
    if (!profile || !verifyPassword(input.password, profile.passwordHash)) {
      return fail(401, "Incorrect email or password.");
    }
    if (!profile.isActive) {
      return fail(403, "This account has been deactivated. Please contact the shop.");
    }

    // A successful sign-in clears the account's failure budget.
    resetRateLimit(accountKey);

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
