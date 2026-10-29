import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handleApiError, ok } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/analytics?tzOffset=-120 — admin only.
 * Revenue is computed from COMPLETED orders only (cancelled/unpaid excluded).
 * `tzOffset` is the client's `new Date().getTimezoneOffset()` so "today"
 * matches the viewer's local day.
 */

function clientDayStartMs(tzOffsetMin: number): number {
  const shifted = new Date(Date.now() - tzOffsetMin * 60000);
  shifted.setUTCHours(0, 0, 0, 0);
  return shifted.getTime() + tzOffsetMin * 60000;
}

function labelForDay(ms: number, tzOffsetMin: number): string {
  return new Date(ms - tzOffsetMin * 60000).toISOString().slice(0, 10);
}

function labelForMonth(ms: number, tzOffsetMin: number): string {
  return new Date(ms - tzOffsetMin * 60000).toISOString().slice(0, 7);
}

export async function GET(req: Request) {
  try {
    await requireRole("admin");

    const url = new URL(req.url);
    const tzOffset = Number(url.searchParams.get("tzOffset") ?? "0") || 0;

    const dayMs = 86_400_000;
    const todayStart = clientDayStartMs(tzOffset);
    const tomorrowStart = todayStart + dayMs;

    /* ---------------- today ---------------- */
    const todayOrders = await db.order.findMany({
      where: { createdAt: { gte: new Date(todayStart), lt: new Date(tomorrowStart) } },
      select: { status: true, totalAmount: true },
    });

    const today = {
      orders: todayOrders.length,
      revenue: Math.round(
        todayOrders
          .filter((o) => o.status === "completed")
          .reduce((s, o) => s + o.totalAmount, 0) * 100
      ) / 100,
      pending: todayOrders.filter((o) => o.status === "pending").length,
      completed: todayOrders.filter((o) => o.status === "completed").length,
      cancelled: todayOrders.filter((o) => o.status === "cancelled").length,
    };

    /* ---------------- daily (last 7 days) ---------------- */
    const daily = [] as Array<{ date: string; orders: number; revenue: number }>;
    for (let i = 6; i >= 0; i--) {
      const start = todayStart - i * dayMs;
      const end = start + dayMs;
      const rows = await db.order.findMany({
        where: { createdAt: { gte: new Date(start), lt: new Date(end) } },
        select: { status: true, totalAmount: true },
      });
      daily.push({
        date: labelForDay(start, tzOffset),
        orders: rows.length,
        revenue: Math.round(
          rows.filter((r) => r.status === "completed").reduce((s, r) => s + r.totalAmount, 0) * 100
        ) / 100,
      });
    }

    /* ---------------- weekly (last 6 weeks) ---------------- */
    const weekly = [] as Array<{ weekStart: string; orders: number; revenue: number }>;
    for (let i = 5; i >= 0; i--) {
      const start = todayStart - i * 7 * dayMs;
      const end = start + 7 * dayMs;
      const rows = await db.order.findMany({
        where: { createdAt: { gte: new Date(start), lt: new Date(end) } },
        select: { status: true, totalAmount: true },
      });
      weekly.push({
        weekStart: labelForDay(start, tzOffset),
        orders: rows.length,
        revenue: Math.round(
          rows.filter((r) => r.status === "completed").reduce((s, r) => s + r.totalAmount, 0) * 100
        ) / 100,
      });
    }

    /* ---------------- monthly (last 6 months) ---------------- */
    const monthly = [] as Array<{ month: string; orders: number; revenue: number }>;
    const shiftedNow = new Date(Date.now() - tzOffset * 60000);
    for (let i = 5; i >= 0; i--) {
      // month start in "shifted local" space
      const startShifted = new Date(
        Date.UTC(shiftedNow.getUTCFullYear(), shiftedNow.getUTCMonth() - i, 1)
      );
      const endShifted = new Date(
        Date.UTC(shiftedNow.getUTCFullYear(), shiftedNow.getUTCMonth() - i + 1, 1)
      );
      const start = startShifted.getTime() + tzOffset * 60000;
      const end = endShifted.getTime() + tzOffset * 60000;
      const rows = await db.order.findMany({
        where: { createdAt: { gte: new Date(start), lt: new Date(end) } },
        select: { status: true, totalAmount: true },
      });
      monthly.push({
        month: labelForMonth(start, tzOffset),
        orders: rows.length,
        revenue: Math.round(
          rows.filter((r) => r.status === "completed").reduce((s, r) => s + r.totalAmount, 0) * 100
        ) / 100,
      });
    }

    return ok({ analytics: { today, daily, weekly, monthly } });
  } catch (e) {
    return handleApiError(e);
  }
}
