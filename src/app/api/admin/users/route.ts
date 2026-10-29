import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handleApiError, ok } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

/** GET /api/admin/users — admin only. Staff & customer account management. */
export async function GET() {
  try {
    await requireRole("admin");

    const profiles = await db.profile.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
    });

    return ok({
      users: profiles.map((p) => ({
        id: p.id,
        email: p.email,
        fullName: p.fullName,
        role: p.role,
        isActive: p.isActive,
        createdAt: p.createdAt.toISOString(),
        orderCount: p._count.orders,
      })),
    });
  } catch (e) {
    return handleApiError(e);
  }
}
