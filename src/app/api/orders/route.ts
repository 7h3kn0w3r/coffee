import { db } from "@/lib/db";
import {
  assertSameOrigin,
  generateTrackingRef,
  requireUser,
  isStaff,
} from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { createOrderSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

const DUPLICATE_WINDOW_MS = 20_000;

function serializeOrder(
  order: { id: string; status: string; totalAmount: number; trackingRef: string; createdAt: Date; updatedAt: Date },
  items: Array<{
    productId: string | null;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    id?: string;
  }>,
  customerName?: string
) {
  return {
    id: order.id,
    status: order.status,
    totalAmount: order.totalAmount,
    trackingRef: order.trackingRef,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    customerName,
    items,
  };
}

/**
 * GET /api/orders
 * - customers: their own orders only
 * - baristas/admins: all orders (optional ?status= &from= &to= filters)
 */
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const status = url.searchParams.get("status")?.trim();
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");

    const orders = await db.order.findMany({
      where: {
        ...(isStaff(user.role) ? {} : { userId: user.id }),
        ...(status && status !== "all" ? { status } : {}),
        ...(from || to
          ? {
              createdAt: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(`${to}T23:59:59.999`) } : {}),
              },
            }
          : {}),
      },
      include: { items: true, user: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return ok({
      orders: orders.map((o) =>
        serializeOrder(
          o,
          o.items.map((i) => ({
            id: i.id,
            productId: i.productId,
            productName: i.productName,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            subtotal: i.subtotal,
          })),
          o.user.fullName
        )
      ),
    });
  } catch (e) {
    return handleApiError(e);
  }
}

/**
 * POST /api/orders — place an order (any authenticated user).
 * Prices are ALWAYS re-computed from the database; client input only
 * carries product ids and quantities. Prevents duplicate submissions.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    const input = createOrderSchema.parse(body);

    // Merge duplicate product lines
    const quantities = new Map<string, number>();
    for (const item of input.items) {
      quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
    }
    const productIds = [...quantities.keys()];

    const products = await db.product.findMany({ where: { id: { in: productIds } } });
    const byId = new Map(products.map((p) => [p.id, p]));

    for (const [pid, qty] of quantities) {
      const product = byId.get(pid);
      if (!product || !product.isActive) {
        return fail(422, "One of the items in your cart is no longer available.");
      }
      if (!product.isAvailable) {
        return fail(422, `"${product.name}" is currently sold out. Please remove it to continue.`);
      }
      if (qty > 50) {
        return fail(422, `You can order at most 50 of "${product.name}".`);
      }
    }

    // Duplicate-submission guard: identical item composition within the window
    const recentOrders = await db.order.findMany({
      where: { userId: user.id, createdAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) } },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    const isDuplicate = recentOrders.some(
      (recent) =>
        recent.items.length === quantities.size &&
        recent.items.every((i) => quantities.get(i.productId ?? "") === i.quantity)
    );
    if (isDuplicate) {
      return fail(
        409,
        "This order was just submitted. Check “My Orders” to track it.",
        "DUPLICATE_ORDER"
      );
    }

    // Server-side price snapshot & total
    const lines = [...quantities.entries()].map(([pid, qty]) => {
      const product = byId.get(pid)!;
      const unitPrice = Math.round(product.price * 100) / 100;
      return {
        productId: pid,
        productName: product.name,
        quantity: qty,
        unitPrice,
        subtotal: Math.round(unitPrice * qty * 100) / 100,
      };
    });
    const total = Math.round(lines.reduce((sum, l) => sum + l.subtotal, 0) * 100) / 100;

    const order = await db.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          userId: user.id,
          status: "pending",
          totalAmount: total,
          trackingRef: generateTrackingRef(),
        },
      });
      await tx.orderItem.createMany({
        data: lines.map((l) => ({ ...l, orderId: created.id })),
      });
      return created;
    });

    return ok({ order: serializeOrder(order, lines, user.fullName) });
  } catch (e) {
    return handleApiError(e);
  }
}
