import { db } from "@/lib/db";
import { assertSameOrigin } from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { trackOrderSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

/**
 * POST /api/orders/track — public (guest-friendly).
 * Returns only non-sensitive data: status, items, total and the
 * customer's first name. Never exposes emails, ids or other orders.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = await req.json().catch(() => ({}));
    const input = trackOrderSchema.parse(body);

    const ref = input.reference.trim().toUpperCase();
    const order = await db.order.findUnique({
      where: { trackingRef: ref },
      include: { items: true, user: { select: { fullName: true } } },
    });
    if (!order) {
      return fail(404, "No order found with that tracking reference.");
    }

    return ok({
      order: {
        trackingRef: order.trackingRef,
        status: order.status,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
        customerFirstName: order.user.fullName.split(" ")[0],
        items: order.items.map((i) => ({
          productName: i.productName,
          quantity: i.quantity,
          subtotal: i.subtotal,
        })),
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}
