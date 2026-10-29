"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, CheckCircle2, Clock, Copy, Package, Radar, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { navigate } from "@/lib/router";
import type { OrderDTO, OrderStatus } from "@/lib/types";

const ACTIVE_STATUSES: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  "pending",
  "preparing",
  "ready",
]);

/** Copies text with a legacy fallback for browsers without the async clipboard API. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div
      className="blob-hover flex flex-col gap-2 border-2 border-espresso/80 bg-card p-4 transition-all hover:border-dashed sm:p-5"
      style={{ borderRadius: "var(--blob)" }}
    >
      <div className="flex items-center gap-2 text-caramel-dark">
        {icon}
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">{label}</span>
      </div>
      <p className="font-display text-2xl font-bold text-espresso sm:text-3xl">{value}</p>
    </div>
  );
}

function OrderRow({ order, onOpen }: { order: OrderDTO; onOpen: () => void }) {
  const summary = order.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ");
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className="blob-hover group cursor-pointer border-2 border-espresso/80 bg-card p-4 transition-all hover:border-dashed sm:p-5"
      style={{ borderRadius: "var(--blob)" }}
      aria-label={`View order ${order.trackingRef}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <div className="flex items-center gap-2.5">
          <StatusBadge status={order.status} />
          <span className="text-xs text-coffee/70">{timeAgo(order.createdAt)}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-display text-lg font-bold text-espresso">
            {formatMoney(order.totalAmount)}
          </span>
          <span className="font-mono text-xs text-caramel-dark">{order.trackingRef}</span>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-coffee/85">{summary || "No items"}</p>
    </div>
  );
}

function OrderDetailDialog({
  order,
  copied,
  onCopy,
  onTrack,
  onClose,
}: {
  order: OrderDTO | null;
  copied: boolean;
  onCopy: () => void;
  onTrack: (ref: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={order !== null} onOpenChange={(open) => !open && onClose()}>
      {order ? (
        <DialogContent className="max-h-[85vh] overflow-y-auto custom-scroll sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2 font-display text-espresso">
              Order receipt
              <span className="font-mono text-xs font-normal text-caramel-dark">
                {order.trackingRef}
              </span>
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              <StatusBadge status={order.status} />
              <span>Placed {formatDateTime(order.createdAt)}</span>
            </DialogDescription>
          </DialogHeader>

          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-espresso">Item</TableHead>
                <TableHead className="text-center text-espresso">Qty</TableHead>
                <TableHead className="text-right text-espresso">Unit</TableHead>
                <TableHead className="text-right text-espresso">Subtotal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.items.map((i) => (
                <TableRow key={i.id} className="hover:bg-cream-dark/40">
                  <TableCell className="font-medium text-espresso">{i.productName}</TableCell>
                  <TableCell className="text-center text-coffee">{i.quantity}</TableCell>
                  <TableCell className="text-right text-coffee">
                    {formatMoney(i.unitPrice)}
                  </TableCell>
                  <TableCell className="text-right text-coffee">{formatMoney(i.subtotal)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={3} className="text-right font-semibold text-espresso">
                  Total
                </TableCell>
                <TableCell className="text-right font-display text-lg font-bold text-espresso">
                  {formatMoney(order.totalAmount)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-espresso/15 bg-cream/60 px-3 py-2">
            <span className="truncate font-mono text-sm text-caramel-dark">
              {order.trackingRef}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={onCopy}
              className="shrink-0 border-espresso/30 bg-card hover:bg-espresso/5"
              aria-label="Copy tracking reference"
            >
              {copied ? (
                <Check className="size-4" aria-hidden />
              ) : (
                <Copy className="size-4" aria-hidden />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>

          <p className="text-xs text-coffee/70">Last update {formatDateTime(order.updatedAt)}</p>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              onClick={() => onTrack(order.trackingRef)}
              className="bg-espresso text-cream hover:bg-caramel hover:text-espresso"
            >
              <Radar className="size-4" aria-hidden />
              Track this order
            </Button>
            <Button
              variant="outline"
              onClick={onClose}
              className="border-espresso/30 bg-card hover:bg-espresso/5"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

export function CustomerDashboard() {
  const { user, loading, allowed } = useRequireRole();
  const { toast } = useToast();
  const [orders, setOrders] = useState<OrderDTO[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ orders: OrderDTO[] }>("/api/orders");
      setOrders(data.orders);
      setLoadError(null);
    } catch (e) {
      setLoadError(
        e instanceof ApiClientError ? e.message : "Could not load your orders. Please try again."
      );
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const hasActive = useMemo(
    () => (orders ?? []).some((o) => ACTIVE_STATUSES.has(o.status)),
    [orders]
  );

  /* Auto-refresh while an order is in flight (skip when the tab is hidden). */
  useEffect(() => {
    if (!hasActive) return;
    const id = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 8000);
    return () => window.clearInterval(id);
  }, [hasActive, load]);

  const selected = useMemo(
    () => (orders ?? []).find((o) => o.id === selectedId) ?? null,
    [orders, selectedId]
  );

  const stats = useMemo(() => {
    const list = orders ?? [];
    const completed = list.filter((o) => o.status === "completed");
    return {
      total: list.length,
      active: list.filter((o) => ACTIVE_STATUSES.has(o.status)).length,
      completed: completed.length,
      spent: completed.reduce((sum, o) => sum + o.totalAmount, 0),
    };
  }, [orders]);

  const handleCopy = useCallback(async () => {
    if (!selected) return;
    const ok = await copyText(selected.trackingRef);
    if (ok) {
      setCopied(true);
      toast({ title: "Reference copied", description: selected.trackingRef });
      window.setTimeout(() => setCopied(false), 1500);
    } else {
      toast({
        title: "Couldn't copy",
        description: "Please copy the reference manually.",
        variant: "destructive",
      });
    }
  }, [selected, toast]);

  const openOrder = useCallback((id: string) => {
    setSelectedId(id);
    setCopied(false);
  }, []);

  if (loading) return <LoadingBlock label="Warming up your corner…" />;
  if (!allowed || !user) return null;

  const firstName = user.fullName.split(" ")[0] || "friend";

  return (
    <PageShell>
      <DashboardHeading
        eyebrow="CUSTOMER CORNER"
        title={`Welcome back, ${firstName}`}
        description="Your cups, your history, your tracking — all in one place."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Package className="size-4" aria-hidden />}
          label="Total orders"
          value={String(stats.total)}
        />
        <StatCard
          icon={<Clock className="size-4" aria-hidden />}
          label="Active orders"
          value={String(stats.active)}
        />
        <StatCard
          icon={<CheckCircle2 className="size-4" aria-hidden />}
          label="Completed"
          value={String(stats.completed)}
        />
        <StatCard
          icon={<Wallet className="size-4" aria-hidden />}
          label="Total spent"
          value={formatMoney(stats.spent)}
        />
      </div>

      <section className="mt-10" aria-labelledby="my-orders-heading">
        <h2 id="my-orders-heading" className="font-display text-2xl font-bold text-espresso">
          My orders
        </h2>
        <p className="mt-1 text-sm text-coffee/80">
          Tap an order for the full receipt{hasActive ? " — active orders refresh automatically." : "."}
        </p>

        <div className="mt-5">
          {loadError !== null ? (
            <EmptyState
              title="Couldn't load your orders"
              description={loadError}
              actionLabel="Try again"
              onAction={() => void load()}
            />
          ) : orders === null ? (
            <div className="flex flex-col gap-4" aria-hidden>
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="space-y-3 rounded-2xl border border-espresso/10 bg-card p-5"
                >
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ))}
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              title="No orders yet"
              description="Your first cup is waiting — explore the menu."
              actionLabel="Browse the menu"
              onAction={() => navigate("/menu")}
            />
          ) : (
            <div className="custom-scroll flex max-h-[32rem] flex-col gap-4 overflow-y-auto pr-1">
              {orders.map((o) => (
                <OrderRow key={o.id} order={o} onOpen={() => openOrder(o.id)} />
              ))}
            </div>
          )}
        </div>
      </section>

      <OrderDetailDialog
        order={selected}
        copied={copied}
        onCopy={() => void handleCopy()}
        onTrack={(ref) => navigate(`/track?ref=${ref}`)}
        onClose={() => setSelectedId(null)}
      />
    </PageShell>
  );
}
