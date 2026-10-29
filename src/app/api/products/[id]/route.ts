import { db } from "@/lib/db";
import { assertSameOrigin, getSessionUser, isStaff, requireRole } from "@/lib/auth";
import { handleApiError, fail, ok } from "@/lib/api-helpers";
import { productPatchSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

function serialize(p: NonNullable<Awaited<ReturnType<typeof db.product.findUnique>>>) {
  return {
    ...p,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** GET /api/products/[id] — public for active products; admins can view inactive ones. */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const product = await db.product.findUnique({ where: { id } });
    if (!product) return fail(404, "Product not found.");

    if (!product.isActive) {
      const user = await getSessionUser();
      if (!user || !isStaff(user.role)) return fail(404, "Product not found.");
    }
    return ok({ product: serialize(product) });
  } catch (e) {
    return handleApiError(e);
  }
}

/** PATCH /api/products/[id] — admin only. */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    assertSameOrigin(req);
    await requireRole("admin");
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const input = productPatchSchema.parse(body);

    const existing = await db.product.findUnique({ where: { id } });
    if (!existing) return fail(404, "Product not found.");

    const product = await db.product.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.price !== undefined
          ? { price: Math.round(input.price * 100) / 100 }
          : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
      },
    });

    return ok({ product: serialize(product) });
  } catch (e) {
    return handleApiError(e);
  }
}

/** DELETE /api/products/[id] — admin only (soft delete / deactivate). */
export async function DELETE(req: Request, { params }: Ctx) {
  try {
    assertSameOrigin(req);
    await requireRole("admin");
    const { id } = await params;

    const existing = await db.product.findUnique({ where: { id } });
    if (!existing) return fail(404, "Product not found.");

    // Soft delete keeps historical order items intact.
    const product = await db.product.update({
      where: { id },
      data: { isActive: false, isAvailable: false },
    });

    return ok({ product: serialize(product), deactivated: true });
  } catch (e) {
    return handleApiError(e);
  }
}
