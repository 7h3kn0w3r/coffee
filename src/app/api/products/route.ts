import { db } from "@/lib/db";
import { assertSameOrigin, getSessionUser, isStaff, requireRole } from "@/lib/auth";
import { handleApiError, ok } from "@/lib/api-helpers";
import { productInputSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

/** GET /api/products — public catalog. Admins can pass ?all=1 to include inactive. */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const category = url.searchParams.get("category")?.trim();
    const search = url.searchParams.get("search")?.trim();
    const all = url.searchParams.get("all") === "1";

    let includeInactive = false;
    if (all) {
      const user = await getSessionUser();
      includeInactive = !!user && isStaff(user.role);
    }

    const products = await db.product.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(category && category !== "All" ? { category } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { description: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    });

    return ok({
      products: products.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
    });
  } catch (e) {
    return handleApiError(e);
  }
}

/** POST /api/products — admin only. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await requireRole("admin");
    const body = await req.json().catch(() => ({}));
    const input = productInputSchema.parse(body);

    const product = await db.product.create({
      data: {
        name: input.name,
        description: input.description,
        price: Math.round(input.price * 100) / 100,
        imageUrl: input.imageUrl,
        category: input.category,
        isAvailable: input.isAvailable,
      },
    });

    return ok({
      product: {
        ...product,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}
