"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BellRing, CheckCircle2, Flame, Hourglass, RefreshCw } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireRole } from "@/components/session-provider";
import {
  DashboardHeading,
  EmptyState,
  LoadingBlock,
  PageShell,
  StatusBadge,
} from "@/components/coffee/shared";
import { useToast } from "@/hooks/use-toast";
import { api, ApiClientError } from "@/lib/api-client";
import { formatDateTime, formatMoney, timeAgo } from "@/lib/format";
import type { OrderDTO, OrderStatus } from "@/lib/types";

const BOARD_COLUMNS: Array<{ status: OrderStatus; title: string; empty: string }> = [
  { status: "pending", title: "Pending", empty: "No pending orders — enjoy the calm." },
  { status: "preparing", title: "Preparing", empty: "No preparing orders — enjoy the calm." },
  { status: "ready", title: "Ready", empty: "No ready orders — enjoy the calm." },
];

const NEXT_STEP: Partial<Record<OrderStatus, { label: string; next: OrderStatus }>> = {
  pending: { label: "Start preparing", next: "preparing" },
  preparing: { label: "Mark ready", next: "ready" },
  ready: { label: "Mark completed", next: "completed" },
};

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof ApiClientError ? e.message : fallback;
}

function DarkStat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-cream/15 bg-espresso-deep/60 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-caramel">
        {icon}
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">{label}</span>
      </div>
      <p className="mt-2 font-display text-3xl font-bold text-cream sm:text-4xl">{value}</p>
    </div>
  );
}

function BoardCard({
  order,
  busy,
  onOpen,
  onAdvance,
  onCancel,
}: {
  order: OrderDTO;
  busy: boolean;
  onOpen: () => void;
  onAdvance: () => void;
  onCancel: () => void;
}) {
  const step = NEXT_STEP[order.status];
  return (
    <article
      className={`rounded-2xl border bg-espresso-deep/70 p-4 transition-colors ${
        busy ? "border-caramel/40 opacity-80" : "border-cream/15 hover:border-caramel/40"
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full cursor-pointer flex-col gap-2 text-left"
        aria-label={`View details for order ${order.trackingRef}`}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-caramel">{order.trackingRef}</span>
          <span className="text-xs text-cream/60">{timeAgo(order.createdAt)}</span>
        </span>
        <span className="text-sm font-semibold text-cream">
          {order.customerName ?? "Walk-in customer"}
        </span>
        <ul className="flex flex-col gap-1">
          {order.items.map((i) => (
            <li key={i.id} className="text-sm text-cream/85">
              {i.quantity} × {i.productName}
            </li>
          ))}
        </ul>
      </button>
      <Separator className="my-3 bg-cream/15" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-cream">{formatMoney(order.totalAmount)}</span>
        {step ? (
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={onAdvance}
              className="bg-caramel text-espresso hover:bg-cream"
            >
              {step.label}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={onCancel}
              className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
            >
              Cancel
            </Button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function OrderDetailDialog({
  order,
  busy,
  onAdvance,
  onCancel,
  onClose,
}: {
  order: OrderDTO | null;
  busy: boolean;
  onAdvance: (next: OrderStatus) => void;
  onCancel: () => void;
  onClose: () => void;
}) {
  const step = order ? NEXT_STEP[order.status] : undefined;
  return (
    <Dialog open={order !== null} onOpenChange={(open) => !open && onClose()}>
      {order ? (
        <DialogContent className="max-h-[85vh] overflow-y-auto custom-scroll border-cream/20 bg-espresso-deep text-cream sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2 font-display">
              Order
              <span className="font-mono text-sm font-normal text-caramel">
                {order.trackingRef}
              </span>
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2 text-cream/70">
              <StatusBadge status={order.status} />
              <span>{order.customerName ?? "Walk-in customer"}</span>
              <span aria-hidden>·</span>
              <span>{formatDateTime(order.createdAt)}</span>
            </DialogDescription>
          </DialogHeader>

          <ul className="flex flex-col gap-2">
            {order.items.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-cream/10 bg-espresso/60 px-3 py-2 text-sm"
              >
                <span className="text-cream/85">
                  {i.quantity} × {i.productName}
                </span>
                <span className="text-cream/70">{formatMoney(i.subtotal)}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-cream/70">Total</span>
            <span className="font-display text-2xl font-bold text-caramel">
              {formatMoney(order.totalAmount)}
            </span>
          </div>
          <p className="text-xs text-cream/50">Last update {formatDateTime(order.updatedAt)}</p>

          {step ? (
            <DialogFooter className="gap-2">
              <Button
                variant="ghost"
                disabled={busy}
                onClick={onCancel}
                className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
              >
                Cancel order
              </Button>
              <Button
                disabled={busy}
                onClick={() => onAdvance(step.next)}
                className="bg-caramel text-espresso hover:bg-cream"
              >
                {step.label}
              </Button>
            </DialogFooter>
          ) : null}
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

export function BaristaDashboard() {
  const { loading, allowed } = useRequireRole("barista", "admin");
  const { toast } = useToast();
  const [orders, setOrders] = useState<OrderDTO[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderDTO | null>(null);

  const load = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const data = await api<{ orders: OrderDTO[] }>("/api/orders");
        setOrders(data.orders);
        setLoadError(null);
      } catch (e) {
        const message = errorMessage(e, "Could not load the order board.");
        if (manual) {
          toast({ title: "Refresh failed", description: message, variant: "destructive" });
        } else {
          setLoadError(message);
        }
      } finally {
        if (manual) setRefreshing(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  /* Live polling — the board refreshes itself every few seconds. */
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 6000);
    return () => window.clearInterval(id);
  }, [load]);

  const grouped = useMemo(() => {
    const list = orders ?? [];
    const byStatus: Record<OrderStatus, OrderDTO[]> = {
      pending: [],
      preparing: [],
      ready: [],
      completed: [],
      cancelled: [],
    };
    for (const o of list) byStatus[o.status].push(o);
    const finished = [...byStatus.completed, ...byStatus.cancelled].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    return {
      byStatus,
      finished: finished.slice(0, 8),
      completedToday: byStatus.completed.filter((o) => isToday(o.updatedAt)).length,
    };
  }, [orders]);

  const selected = useMemo(
    () => (orders ?? []).find((o) => o.id === selectedId) ?? null,
    [orders, selectedId]
  );

  const updateStatus = useCallback(
    async (order: OrderDTO, status: OrderStatus) => {
      setBusyId(order.id);
      try {
        await api(`/api/orders/${order.id}`, { method: "PATCH", body: { status } });
        toast({
          title: `Order ${order.trackingRef} → ${status}`,
          description:
            status === "cancelled" ? "The order was cancelled." : "The board is up to date.",
        });
      } catch (e) {
        toast({
          title: "Update failed",
          description: errorMessage(e, "Please try again."),
          variant: "destructive",
        });
      } finally {
        setBusyId(null);
      }
      await load();
    },
    [load, toast]
  );

  if (loading) return <LoadingBlock label="Firing up the station…" />;
  if (!allowed) return null;

  return (
    <section className="texture-dots min-h-dvh w-full bg-espresso pb-20 text-cream">
      <PageShell>
        <DashboardHeading
          dark
          eyebrow="BARISTA STATION"
          title="The Order Board"
          description="New orders stream in automatically — no refresh needed."
        />

        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2.5 text-sm text-cream/70">
            <span className="size-2.5 animate-live rounded-full bg-caramel" aria-hidden />
            Live — updating every few seconds
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load(true)}
            disabled={refreshing}
            className="border-cream/25 bg-transparent text-cream hover:bg-cream/10 hover:text-cream"
            aria-label="Refresh the order board"
          >
            <RefreshCw className={refreshing ? "animate-spin" : ""} aria-hidden />
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <DarkStat
            icon={<Hourglass className="size-4" aria-hidden />}
            label="Pending"
            value={String(grouped.byStatus.pending.length)}
          />
          <DarkStat
            icon={<Flame className="size-4" aria-hidden />}
            label="Preparing"
            value={String(grouped.byStatus.preparing.length)}
          />
          <DarkStat
            icon={<BellRing className="size-4" aria-hidden />}
            label="Ready"
            value={String(grouped.byStatus.ready.length)}
          />
          <DarkStat
            icon={<CheckCircle2 className="size-4" aria-hidden />}
            label="Completed today"
            value={String(grouped.completedToday)}
          />
        </div>

        <div className="mt-10">
          {orders === null && loadError === null ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3" aria-hidden>
              {BOARD_COLUMNS.map((col) => (
                <div key={col.status} className="flex flex-col gap-4">
                  <Skeleton className="h-7 w-28 bg-cream/10" />
                  <Skeleton className="h-48 rounded-2xl bg-cream/10" />
                  <Skeleton className="h-48 rounded-2xl bg-cream/10" />
                </div>
              ))}
            </div>
          ) : loadError !== null ? (
            <EmptyState
              dark
              title="The board went dark"
              description={loadError}
              actionLabel="Try again"
              onAction={() => void load()}
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {BOARD_COLUMNS.map((col) => (
                <section
                  key={col.status}
                  aria-label={`${col.title} orders`}
                  className="flex flex-col gap-4"
                >
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-cream">{col.title}</h2>
                    <Badge
                      variant="outline"
                      className="border-cream/25 bg-cream/10 text-cream"
                      aria-label={`${grouped.byStatus[col.status].length} ${col.title.toLowerCase()} orders`}
                    >
                      {grouped.byStatus[col.status].length}
                    </Badge>
                  </header>
                  {grouped.byStatus[col.status].length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-cream/20 px-4 py-10 text-center text-sm text-cream/50">
                      {col.empty}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {grouped.byStatus[col.status].map((o) => {
                        const step = NEXT_STEP[o.status];
                        return (
                          <BoardCard
                            key={o.id}
                            order={o}
                            busy={busyId === o.id}
                            onOpen={() => setSelectedId(o.id)}
                            onAdvance={() =>
                              step ? void updateStatus(o, step.next) : undefined
                            }
                            onCancel={() => setCancelTarget(o)}
                          />
                        );
                      })}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>

        <section className="mt-10" aria-labelledby="recently-finished-heading">
          <h2
            id="recently-finished-heading"
            className="font-display text-xl font-semibold text-cream"
          >
            Recently finished
          </h2>
          <div className="mt-4">
            {grouped.finished.length === 0 ? (
              <EmptyState
                dark
                title="Nothing finished yet"
                description="Completed and cancelled orders will land here."
              />
            ) : (
              <div className="custom-scroll max-h-72 overflow-y-auto rounded-2xl border border-cream/15 bg-espresso-deep/50">
                {grouped.finished.map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-cream/10 px-4 py-3 last:border-b-0"
                  >
                    <span className="font-mono text-xs text-caramel">{o.trackingRef}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-cream/85">
                      {o.customerName ?? "Walk-in customer"}
                    </span>
                    <StatusBadge status={o.status} />
                    <span className="text-sm font-semibold text-cream">
                      {formatMoney(o.totalAmount)}
                    </span>
                    <span className="text-xs text-cream/50">{timeAgo(o.updatedAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <OrderDetailDialog
          order={selected}
          busy={selected !== null && busyId === selected.id}
          onAdvance={(next) => selected && void updateStatus(selected, next)}
          onCancel={() => selected && setCancelTarget(selected)}
          onClose={() => setSelectedId(null)}
        />

        <AlertDialog
          open={cancelTarget !== null}
          onOpenChange={(open) => !open && setCancelTarget(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
              <AlertDialogDescription>
                {cancelTarget
                  ? `Order ${cancelTarget.trackingRef} for ${
                      cancelTarget.customerName ?? "the customer"
                    } (${formatMoney(cancelTarget.totalAmount)}) will be cancelled. This cannot be undone.`
                  : ""}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white hover:bg-destructive/90"
                onClick={() => {
                  if (cancelTarget) void updateStatus(cancelTarget, "cancelled");
                }}
              >
                Cancel order
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </PageShell>
    </section>
  );
}
