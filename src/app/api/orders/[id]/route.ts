import { db } from "@/lib/db";
import { assertSameOrigin, isStaff, requireRole, requireUser } from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { STATUS_TRANSITIONS, type OrderStatus } from "@/lib/types";
import { orderStatusPatchSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/orders/[id] — customers see their own; staff see any. */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const order = await db.order.findUnique({
      where: { id },
      include: { items: true, user: { select: { fullName: true } } },
    });
    if (!order) return fail(404, "Order not found.");

    if (!isStaff(user.role) && order.userId !== user.id) {
      return fail(403, "You can only view your own orders.");
    }

    return ok({
      order: {
        id: order.id,
        status: order.status,
        totalAmount: order.totalAmount,
        trackingRef: order.trackingRef,
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
        customerName: order.user.fullName,
        items: order.items.map((i) => ({
          id: i.id,
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          subtotal: i.subtotal,
        })),
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}

/**
 * PATCH /api/orders/[id] — baristas and admins only.
 * Enforces the status lifecycle: pending → preparing → ready → completed,
 * with cancellation allowed from any non-terminal state. Customers can
 * never change order statuses.
 */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    assertSameOrigin(req);
    await requireRole("barista", "admin");
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const input = orderStatusPatchSchema.parse(body);

    const order = await db.order.findUnique({ where: { id } });
    if (!order) return fail(404, "Order not found.");

    const current = order.status as OrderStatus;
    const next = input.status;
    if (current === next) {
      return fail(400, `This order is already marked as "${next}".`);
    }
    if (!STATUS_TRANSITIONS[current].includes(next)) {
      return fail(
        400,
        `Cannot move an order from "${current}" to "${next}".`
      );
    }

    const updated = await db.order.update({
      where: { id },
      data: { status: next },
    });

    return ok({
      order: {
        id: updated.id,
        status: updated.status,
        totalAmount: updated.totalAmount,
        trackingRef: updated.trackingRef,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}

/**
 * DELETE /api/orders/[id] — cancel an order.
 * - customers may cancel their own order while it is still `pending` or `preparing`
 * - baristas and admins may cancel any order that is not already finished
 * Cancelling is a status change, not a row delete: the history stays intact.
 */
export async function DELETE(req: Request, { params }: Ctx) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await params;

    const order = await db.order.findUnique({ where: { id } });
    if (!order) return fail(404, "Order not found.");

    const staff = isStaff(user.role);
    if (!staff && order.userId !== user.id) {
      return fail(403, "You can only cancel your own orders.");
    }

    const current = order.status as OrderStatus;
    if (current === "completed") {
      return fail(400, "This order is already completed and cannot be cancelled.");
    }
    if (current === "cancelled") {
      return fail(400, "This order is already cancelled.");
    }
    if (!staff && !["pending", "preparing"].includes(current)) {
      return fail(400, "This order is already being handed over. Please ask a barista.");
    }
    if (!STATUS_TRANSITIONS[current].includes("cancelled")) {
      return fail(400, `Cannot cancel an order that is "${current}".`);
    }

    const updated = await db.order.update({
      where: { id },
      data: { status: "cancelled" },
    });

    return ok({
      order: {
        id: updated.id,
        status: updated.status,
        totalAmount: updated.totalAmount,
        trackingRef: updated.trackingRef,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}
