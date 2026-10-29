import { db } from "@/lib/db";
import { assertSameOrigin, requireRole } from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { adminUserPatchSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/admin/users/[id] — admin only.
 * Guards: cannot change your own role, cannot deactivate yourself, and
 * cannot demote/deactivate the last active admin account.
 */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    assertSameOrigin(req);
    const admin = await requireRole("admin");
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const input = adminUserPatchSchema.parse(body);

    const target = await db.profile.findUnique({ where: { id } });
    if (!target) return fail(404, "User not found.");

    if (admin.id === id) {
      if (input.role !== undefined && input.role !== admin.role) {
        return fail(400, "You cannot change your own role.");
      }
      if (input.isActive === false) {
        return fail(400, "You cannot deactivate your own account.");
      }
    }

    const demotingLastAdmin =
      target.role === "admin" &&
      ((input.role !== undefined && input.role !== "admin") || input.isActive === false);

    if (demotingLastAdmin) {
      const activeAdmins = await db.profile.count({
        where: { role: "admin", isActive: true },
      });
      if (activeAdmins <= 1) {
        return fail(400, "At least one active admin account must remain.");
      }
    }

    const updated = await db.profile.update({
      where: { id },
      data: {
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    // Deactivated users lose their sessions immediately.
    if (input.isActive === false) {
      await db.session.deleteMany({ where: { userId: id } });
    }

    return ok({
      user: {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        role: updated.role,
        isActive: updated.isActive,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}
