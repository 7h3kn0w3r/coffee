"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  BadgeDollarSign,
  CheckCircle2,
  Eye,
  Hourglass,
  PackageX,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  XCircle,
} from "lucide-react";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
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
import {
  formatDate,
  formatDateTime,
  formatDayLabel,
  formatMoney,
  formatMonthLabel,
} from "@/lib/format";
import { buildPath } from "@/lib/router";
import type { AdminUser, Analytics, OrderDTO, OrderStatus, Product, Role } from "@/lib/types";
import { ORDER_STATUSES, PRODUCT_CATEGORIES } from "@/lib/types";

const FALLBACK_IMAGE = "/images/products/signature-latte.png";

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof ApiClientError ? e.message : fallback;
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0] ?? "")
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

/* ------------------------------ shared pieces ------------------------------ */

function StatCard({
  icon,
  label,
  value,
  caption,
  accent = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  caption?: string;
  accent?: boolean;
}) {
  return (
    <div
      className="blob-hover flex flex-col gap-2 border-2 border-espresso/80 bg-card p-4 transition-all hover:border-dashed sm:p-5"
      style={{ borderRadius: "var(--blob)" }}
    >
      <div className={`flex items-center gap-2 ${accent ? "text-caramel-dark" : "text-coffee/80"}`}>
        {icon}
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">{label}</span>
      </div>
      <p
        className={`font-display text-2xl font-bold sm:text-3xl ${
          accent ? "text-caramel-dark" : "text-espresso"
        }`}
      >
        {value}
      </p>
      {caption ? <span className="text-[11px] text-coffee/60">{caption}</span> : null}
    </div>
  );
}

interface BarDatum {
  label: string;
  value: number;
  caption?: string;
}

/** Lightweight CSS bar chart — no chart library needed. */
function BarChart({ data, dark = false }: { data: BarDatum[]; dark?: boolean }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  const peakIndex = max > 0 ? data.findIndex((d) => d.value === max) : -1;

  if (data.length === 0) {
    return (
      <p className={`py-10 text-center text-sm ${dark ? "text-cream/60" : "text-coffee/70"}`}>
        No data yet.
      </p>
    );
  }

  return (
    <div>
      <div className={`flex items-center justify-between text-[11px] ${dark ? "text-cream/60" : "text-coffee/70"}`}>
        <span>{data.length} periods</span>
        <span>Peak {formatMoney(max)}</span>
      </div>
      <div
        className={`mt-2 flex h-44 items-end gap-2 border-b-2 ${
          dark ? "border-cream/20" : "border-espresso/20"
        }`}
      >
        {data.map((d, i) => {
          const pct = d.value <= 0 ? 2 : Math.max((d.value / (max || 1)) * 100, 4);
          const isPeak = i === peakIndex;
          const barClass =
            d.value <= 0
              ? dark
                ? "bg-cream/15"
                : "bg-espresso/10"
              : dark || isPeak
                ? "bg-gradient-to-t from-caramel-dark to-caramel"
                : "bg-gradient-to-t from-espresso to-coffee group-hover:from-caramel-dark group-hover:to-caramel";
          return (
            <div
              key={`${d.label}-${i}`}
              className="group relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center"
              title={`${d.label}: ${formatMoney(d.value)}${d.caption ? ` — ${d.caption}` : ""}`}
            >
              <div
                className={`relative w-full max-w-12 rounded-t-lg transition-colors duration-300 ${barClass}`}
                style={{ height: `${pct}%` }}
              >
                <span
                  className={`absolute -top-5 left-1/2 -translate-x-1/2 rounded-md px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 ${
                    dark ? "bg-cream text-espresso" : "bg-espresso text-cream"
                  }`}
                >
                  {formatMoney(d.value)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-2">
        {data.map((d, i) => (
          <div key={`${d.label}-label-${i}`} className="min-w-0 flex-1 text-center">
            <p
              className={`truncate text-[10px] font-medium ${
                dark ? "text-cream/80" : "text-coffee"
              }`}
            >
              {d.label}
            </p>
            {d.caption ? (
              <p className={`truncate text-[9px] ${dark ? "text-cream/50" : "text-coffee/60"}`}>
                {d.caption}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ overview tab ------------------------------- */

function OverviewTab() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const tzOffset = new Date().getTimezoneOffset();
        const data = await api<{ analytics: Analytics }>(
          `/api/admin/analytics?tzOffset=${tzOffset}`
        );
        if (!cancelled) {
          setAnalytics(data.analytics);
          setLoadError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setLoadError(errorMessage(e, "Could not load analytics. Please try again."));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (loadError !== null) {
    return (
      <EmptyState
        title="Analytics unavailable"
        description={loadError}
        actionLabel="Try again"
        onAction={() => setAttempt((a) => a + 1)}
      />
    );
  }

  if (!analytics) {
    return (
      <div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5" aria-hidden>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3" aria-hidden>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  const dailyData: BarDatum[] = analytics.daily.map((d) => ({
    label: formatDayLabel(d.date),
    value: d.revenue,
    caption: `${d.orders} ${d.orders === 1 ? "order" : "orders"}`,
  }));
  const weeklyData: BarDatum[] = analytics.weekly.map((w) => ({
    label: formatDayLabel(w.weekStart),
    value: w.revenue,
    caption: `${w.orders} ${w.orders === 1 ? "order" : "orders"}`,
  }));
  const monthlyData: BarDatum[] = analytics.monthly.map((m) => ({
    label: formatMonthLabel(m.month),
    value: m.revenue,
    caption: `${m.orders} ${m.orders === 1 ? "order" : "orders"}`,
  }));

  const totals = {
    daily: analytics.daily.reduce((s, d) => s + d.revenue, 0),
    dailyOrders: analytics.daily.reduce((s, d) => s + d.orders, 0),
    weekly: analytics.weekly.reduce((s, w) => s + w.revenue, 0),
    weeklyOrders: analytics.weekly.reduce((s, w) => s + w.orders, 0),
    monthly: analytics.monthly.reduce((s, m) => s + m.revenue, 0),
    monthlyOrders: analytics.monthly.reduce((s, m) => s + m.orders, 0),
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard
          icon={<ShoppingBag className="size-4" aria-hidden />}
          label="Orders"
          value={String(analytics.today.orders)}
          caption="today"
        />
        <StatCard
          accent
          icon={<BadgeDollarSign className="size-4" aria-hidden />}
          label="Revenue"
          value={formatMoney(analytics.today.revenue)}
          caption="today"
        />
        <StatCard
          icon={<Hourglass className="size-4" aria-hidden />}
          label="Pending"
          value={String(analytics.today.pending)}
          caption="today"
        />
        <StatCard
          icon={<CheckCircle2 className="size-4" aria-hidden />}
          label="Completed"
          value={String(analytics.today.completed)}
          caption="today"
        />
        <StatCard
          icon={<XCircle className="size-4" aria-hidden />}
          label="Cancelled"
          value={String(analytics.today.cancelled)}
          caption="today"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="gap-3 rounded-2xl border-espresso/15 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-espresso">Daily sales</h3>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel-dark">
              Last 7 days
            </span>
          </div>
          <p className="text-sm text-coffee/80">
            <span className="font-semibold text-espresso">{formatMoney(totals.daily)}</span>{" "}
            completed revenue across {totals.dailyOrders} orders.
          </p>
          <BarChart data={dailyData} />
        </Card>

        <Card className="gap-3 rounded-2xl border-espresso/15 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-espresso">Weekly sales</h3>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel-dark">
              Last 6 weeks
            </span>
          </div>
          <p className="text-sm text-coffee/80">
            <span className="font-semibold text-espresso">{formatMoney(totals.weekly)}</span>{" "}
            completed revenue across {totals.weeklyOrders} orders.
          </p>
          <BarChart data={weeklyData} />
        </Card>

        <Card className="gap-3 rounded-2xl border-espresso/15 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-espresso">Monthly sales</h3>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel-dark">
              Last 6 months
            </span>
          </div>
          <p className="text-sm text-coffee/80">
            <span className="font-semibold text-espresso">{formatMoney(totals.monthly)}</span>{" "}
            completed revenue across {totals.monthlyOrders} orders.
          </p>
          <BarChart data={monthlyData} />
        </Card>
      </div>
    </div>
  );
}

/* -------------------------------- orders tab ------------------------------- */

function itemsSummary(order: OrderDTO): string {
  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0);
  const first = order.items[0];
  if (!first) return "0 items";
  const more = order.items.length - 1;
  return `${totalQty} ${totalQty === 1 ? "item" : "items"} — ${first.productName}${
    more > 0 ? ` +${more}` : ""
  }`;
}

function AdminOrderDialog({ order, onClose }: { order: OrderDTO | null; onClose: () => void }) {
  return (
    <Dialog open={order !== null} onOpenChange={(open) => !open && onClose()}>
      {order ? (
        <DialogContent className="max-h-[85vh] overflow-y-auto custom-scroll sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2 font-display text-espresso">
              Order
              <span className="font-mono text-xs font-normal text-caramel-dark">
                {order.trackingRef}
              </span>
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              <StatusBadge status={order.status} />
              <span>{order.customerName ?? "Customer"}</span>
              <span aria-hidden>·</span>
              <span>{formatDateTime(order.createdAt)}</span>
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

          <div className="flex flex-col gap-1 text-xs text-coffee/70">
            <span>Placed {formatDateTime(order.createdAt)}</span>
            <span>Last update {formatDateTime(order.updatedAt)}</span>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function OrdersTab() {
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [orders, setOrders] = useState<OrderDTO[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const path = buildPath("/api/orders", {
        status,
        from: from || undefined,
        to: to || undefined,
      });
      const data = await api<{ orders: OrderDTO[] }>(path);
      setOrders(data.orders);
      setLoadError(null);
    } catch (e) {
      setLoadError(errorMessage(e, "Could not load orders. Please try again."));
    }
  }, [status, from, to]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const selected = useMemo(
    () => (orders ?? []).find((o) => o.id === selectedId) ?? null,
    [orders, selectedId]
  );

  const hasFilters = status !== "all" || from !== "" || to !== "";

  return (
    <div>
      <Card className="gap-4 rounded-2xl border-espresso/15 p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="order-status-filter">Status</Label>
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as OrderStatus | "all")}
            >
              <SelectTrigger id="order-status-filter" className="w-44 bg-card">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {ORDER_STATUSES.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="order-from">From</Label>
            <Input
              id="order-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-44 bg-card"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="order-to">To</Label>
            <Input
              id="order-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-44 bg-card"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setStatus("all");
              setFrom("");
              setTo("");
            }}
            disabled={!hasFilters}
            className="border-espresso/30 bg-card hover:bg-espresso/5"
          >
            Clear filters
          </Button>
        </div>
      </Card>

      <div className="mt-5">
        {loadError !== null ? (
          <EmptyState
            title="Couldn't load orders"
            description={loadError}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : orders === null ? (
          <div className="flex flex-col gap-3" aria-hidden>
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            title="No orders match"
            description="Try widening the date range or clearing the status filter."
          />
        ) : (
          <div className="custom-scroll max-h-[32rem] overflow-y-auto rounded-2xl border border-espresso/15 bg-card">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4 text-espresso">Date</TableHead>
                  <TableHead className="text-espresso">Customer</TableHead>
                  <TableHead className="text-espresso">Items</TableHead>
                  <TableHead className="text-espresso">Total</TableHead>
                  <TableHead className="text-espresso">Status</TableHead>
                  <TableHead className="pr-4 text-right text-espresso">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o) => (
                  <TableRow key={o.id} className="hover:bg-cream-dark/40">
                    <TableCell className="pl-4 text-coffee">{formatDateTime(o.createdAt)}</TableCell>
                    <TableCell className="font-medium text-espresso">
                      {o.customerName ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-coffee/85">
                      {itemsSummary(o)}
                    </TableCell>
                    <TableCell className="font-semibold text-espresso">
                      {formatMoney(o.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedId(o.id)}
                        className="border-espresso/30 bg-card hover:bg-espresso/5"
                        aria-label={`View order ${o.trackingRef}`}
                      >
                        <Eye className="size-4" aria-hidden />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <AdminOrderDialog order={selected} onClose={() => setSelectedId(null)} />
    </div>
  );
}

/* ------------------------------- products tab ------------------------------ */

interface ProductFormState {
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  category: string;
  isAvailable: boolean;
}

const EMPTY_PRODUCT_FORM: ProductFormState = {
  name: "",
  description: "",
  price: "",
  imageUrl: "",
  category: PRODUCT_CATEGORIES[0],
  isAvailable: true,
};

function ProductEditor({
  open,
  product,
  onClose,
  onSaved,
}: {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: product?.name ?? "",
      description: product?.description ?? "",
      price: product ? String(product.price) : "",
      imageUrl: product?.imageUrl ?? "",
      category: product?.category ?? PRODUCT_CATEGORIES[0],
      isAvailable: product?.isAvailable ?? true,
    });
    setErrors({});
  }, [open, product]);

  const categoryOptions = useMemo(() => {
    const options = new Set<string>(PRODUCT_CATEGORIES);
    if (product?.category) options.add(product.category);
    return [...options];
  }, [product]);

  const handleSave = async () => {
    const price = Number.parseFloat(form.price);
    const nextErrors: { name?: string; price?: string } = {};
    if (form.name.trim().length < 2) nextErrors.name = "Name needs at least 2 characters.";
    if (!Number.isFinite(price) || price <= 0) nextErrors.price = "Enter a price greater than 0.";
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.price) return;

    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        description: form.description.trim(),
        price,
        imageUrl: form.imageUrl.trim(),
        category: form.category,
        isAvailable: form.isAvailable,
      };
      if (product) {
        await api(`/api/products/${product.id}`, { method: "PATCH", body });
        toast({ title: "Product updated", description: `${body.name} was saved.` });
      } else {
        await api("/api/products", { method: "POST", body });
        toast({ title: "Product added", description: `${body.name} joined the menu.` });
      }
      await onSaved();
      onClose();
    } catch (e) {
      toast({
        title: "Could not save product",
        description: errorMessage(e, "Please try again."),
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto custom-scroll sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-espresso">
            {product ? "Edit product" : "Add product"}
          </DialogTitle>
          <DialogDescription>
            {product
              ? `Update the details of ${product.name}.`
              : "Create a new item for the menu."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="product-name">Name</Label>
            <Input
              id="product-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Velvet Flat White"
            />
            {errors.name ? <p className="text-xs text-destructive">{errors.name}</p> : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="A short, delicious description…"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="product-price">Price ($)</Label>
              <Input
                id="product-price"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="4.50"
              />
              {errors.price ? <p className="text-xs text-destructive">{errors.price}</p> : null}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="product-category">Category</Label>
              <Select
                value={form.category}
                onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
              >
                <SelectTrigger id="product-category" className="w-full bg-card">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="product-image">Image URL</Label>
            <div className="flex items-start gap-3">
              <Input
                id="product-image"
                value={form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="/images/products/your-image.png"
              />
              {form.imageUrl.trim() ? (
                <img
                  src={form.imageUrl.trim()}
                  alt="Product image preview"
                  className="size-16 shrink-0 border border-espresso/15 object-cover"
                  style={{ borderRadius: "var(--blob-alt)" }}
                />
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-espresso/15 bg-cream/60 px-3 py-2.5">
            <div>
              <Label htmlFor="product-available" className="text-sm">
                Available for ordering
              </Label>
              <p className="text-xs text-coffee/70">
                Sold-out items stay visible but can&apos;t be ordered.
              </p>
            </div>
            <Switch
              id="product-available"
              checked={form.isAvailable}
              onCheckedChange={(v) => setForm((f) => ({ ...f, isAvailable: v }))}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={saving}
            className="border-espresso/30 bg-card hover:bg-espresso/5"
          >
            Cancel
          </Button>
          <Button
            onClick={() => void handleSave()}
            disabled={saving}
            className="bg-espresso text-cream hover:bg-caramel hover:text-espresso"
          >
            {saving ? "Saving…" : product ? "Save changes" : "Add product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProductsTab() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(true);
  const [editor, setEditor] = useState<{ open: boolean; product: Product | null }>({
    open: false,
    product: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ products: Product[] }>("/api/products?all=1");
      setProducts(data.products);
      setLoadError(null);
    } catch (e) {
      setLoadError(errorMessage(e, "Could not load products. Please try again."));
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const visible = useMemo(
    () => (products ?? []).filter((p) => showInactive || p.isActive),
    [products, showInactive]
  );

  const toggleAvailability = async (p: Product, available: boolean) => {
    setTogglingId(p.id);
    try {
      await api(`/api/products/${p.id}`, { method: "PATCH", body: { isAvailable: available } });
      toast({
        title: available ? "Marked available" : "Marked sold out",
        description: `${p.name} is ${available ? "back on the menu." : "hidden from ordering."}`,
      });
      await load();
    } catch (e) {
      toast({
        title: "Could not update availability",
        description: errorMessage(e, "Please try again."),
        variant: "destructive",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api(`/api/products/${deleteTarget.id}`, { method: "DELETE" });
      toast({
        title: "Product deactivated",
        description: `${deleteTarget.name} was removed from the menu.`,
      });
      setDeleteTarget(null);
      await load();
    } catch (e) {
      toast({
        title: "Could not deactivate",
        description: errorMessage(e, "Please try again."),
        variant: "destructive",
      });
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-espresso">Menu products</h2>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-coffee">
            <Switch
              checked={showInactive}
              onCheckedChange={setShowInactive}
              aria-label="Show inactive products"
            />
            Show inactive
          </label>
          <Button
            onClick={() => setEditor({ open: true, product: null })}
            className="bg-espresso text-cream hover:bg-caramel hover:text-espresso"
          >
            <Plus className="size-4" aria-hidden />
            Add product
          </Button>
        </div>
      </div>

      <div className="mt-5">
        {loadError !== null ? (
          <EmptyState
            title="Couldn't load products"
            description={loadError}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : products === null ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-36 rounded-2xl" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<PackageX className="size-10" aria-hidden />}
            title={products.length === 0 ? "No products yet" : "No active products"}
            description={
              products.length === 0
                ? "Add your first item to get the menu brewing."
                : "All products are inactive — flip “Show inactive” to manage them."
            }
            actionLabel={products.length === 0 ? "Add product" : undefined}
            onAction={products.length === 0 ? () => setEditor({ open: true, product: null }) : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((p) => (
              <article
                key={p.id}
                className="blob-hover flex gap-4 border-2 border-espresso/80 bg-card p-4 transition-all hover:border-dashed"
                style={{ borderRadius: "var(--blob)" }}
              >
                <img
                  src={p.imageUrl || FALLBACK_IMAGE}
                  alt={p.name}
                  className="size-20 shrink-0 border border-espresso/10 object-cover"
                  style={{ borderRadius: "var(--blob-alt)" }}
                  loading="lazy"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-lg font-semibold text-espresso">
                        {p.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <Badge
                          variant="outline"
                          className="border-espresso/15 bg-cream-dark text-coffee"
                        >
                          {p.category}
                        </Badge>
                        {!p.isAvailable ? (
                          <Badge className="border-amber-300 bg-amber-100 text-amber-900">
                            Sold out
                          </Badge>
                        ) : null}
                        {!p.isActive ? (
                          <Badge
                            variant="outline"
                            className="border-espresso/15 bg-cream text-coffee/60"
                          >
                            Inactive
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 font-semibold text-espresso">
                      {formatMoney(p.price)}
                    </span>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                    <label className="flex items-center gap-2 text-xs text-coffee">
                      <Switch
                        checked={p.isAvailable}
                        disabled={togglingId === p.id}
                        onCheckedChange={(v) => void toggleAvailability(p, v)}
                        aria-label={`Toggle availability for ${p.name}`}
                      />
                      {p.isAvailable ? "Available" : "Sold out"}
                    </label>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditor({ open: true, product: p })}
                        className="border-espresso/30 bg-card hover:bg-espresso/5"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Pencil className="size-4" aria-hidden />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteTarget(p)}
                        className="border-destructive/40 bg-card text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Deactivate ${p.name}`}
                      >
                        <Trash2 className="size-4" aria-hidden />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <ProductEditor
        open={editor.open}
        product={editor.product}
        onClose={() => setEditor({ open: false, product: null })}
        onSaved={load}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate product?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `${deleteTarget.name} will be removed from the menu, but it stays in your order history and can be restored anytime.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => void handleDelete()}
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* --------------------------------- users tab ------------------------------- */

const ROLE_BADGE: Record<Role, string> = {
  customer: "border-espresso/15 bg-cream-dark text-coffee",
  barista: "border-caramel/40 bg-caramel/20 text-caramel-dark",
  admin: "border-espresso bg-espresso text-cream",
};

function UsersTab({ currentUserId }: { currentUserId: string }) {
  const { toast } = useToast();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [grantTarget, setGrantTarget] = useState<AdminUser | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<AdminUser | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ users: AdminUser[] }>("/api/admin/users");
      setUsers(data.users);
      setLoadError(null);
    } catch (e) {
      setLoadError(errorMessage(e, "Could not load users. Please try again."));
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const patchUser = useCallback(
    async (
      target: AdminUser,
      body: { role?: Role; isActive?: boolean },
      success: { title: string; description: string }
    ) => {
      setUpdatingId(target.id);
      try {
        await api(`/api/admin/users/${target.id}`, { method: "PATCH", body });
        toast(success);
      } catch (e) {
        toast({
          title: "Update failed",
          description: errorMessage(e, "Please try again."),
          variant: "destructive",
        });
      } finally {
        setUpdatingId(null);
      }
      await load();
    },
    [load, toast]
  );

  const handleRoleChange = (target: AdminUser, role: Role) => {
    if (role === target.role) return;
    if (role === "admin") {
      setGrantTarget(target);
      return;
    }
    void patchUser(target, { role }, {
      title: "Role updated",
      description: `${target.fullName} is now a ${role}.`,
    });
  };

  const handleActiveChange = (target: AdminUser, active: boolean) => {
    if (active) {
      void patchUser(target, { isActive: true }, {
        title: "Account reactivated",
        description: `${target.fullName} can sign in again.`,
      });
    } else {
      setDeactivateTarget(target);
    }
  };

  return (
    <div>
      <p className="max-w-2xl text-sm text-coffee/75">
        Customers register themselves. Baristas and admins are promoted here.
      </p>

      <div className="mt-5">
        {loadError !== null ? (
          <EmptyState
            title="Couldn't load users"
            description={loadError}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : users === null ? (
          <div className="flex flex-col gap-3" aria-hidden>
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <EmptyState title="No accounts yet" description="Registered customers will appear here." />
        ) : (
          <div className="custom-scroll max-h-[32rem] overflow-y-auto rounded-2xl border border-espresso/15 bg-card">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4 text-espresso">Name</TableHead>
                  <TableHead className="text-espresso">Email</TableHead>
                  <TableHead className="text-espresso">Role</TableHead>
                  <TableHead className="text-espresso">Status</TableHead>
                  <TableHead className="text-center text-espresso">Orders</TableHead>
                  <TableHead className="pr-4 text-espresso">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <TableRow key={u.id} className="hover:bg-cream-dark/40">
                      <TableCell className="pl-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-9 border border-espresso/15 bg-cream-dark">
                            <AvatarFallback className="bg-cream-dark text-xs font-semibold text-coffee">
                              {initials(u.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-espresso">
                              {u.fullName}
                              {isSelf ? <span className="text-coffee/60"> (you)</span> : null}
                            </p>
                            <Badge variant="outline" className={`mt-0.5 ${ROLE_BADGE[u.role]}`}>
                              {u.role}
                            </Badge>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate text-coffee/85">
                        {u.email}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={u.role}
                          onValueChange={(v) => handleRoleChange(u, v as Role)}
                          disabled={isSelf || updatingId === u.id}
                        >
                          <SelectTrigger
                            size="sm"
                            className="w-32 capitalize"
                            aria-label={`Change role for ${u.fullName}`}
                            title={isSelf ? "This is you" : undefined}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="customer">Customer</SelectItem>
                            <SelectItem value="barista">Barista</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <label
                          className="flex items-center gap-2 text-xs text-coffee"
                          title={isSelf ? "This is you" : undefined}
                        >
                          <Switch
                            checked={u.isActive}
                            onCheckedChange={(v) => handleActiveChange(u, v)}
                            disabled={isSelf || updatingId === u.id}
                            aria-label={`Toggle account status for ${u.fullName}`}
                          />
                          {u.isActive ? "Active" : "Deactivated"}
                        </label>
                      </TableCell>
                      <TableCell className="text-center text-coffee">{u.orderCount}</TableCell>
                      <TableCell className="pr-4 text-coffee/85">
                        {formatDate(u.createdAt)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <AlertDialog
        open={grantTarget !== null}
        onOpenChange={(open) => !open && setGrantTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Grant admin access?</AlertDialogTitle>
            <AlertDialogDescription>
              {grantTarget
                ? `${grantTarget.fullName} will gain full access to analytics, the menu and user management.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not now</AlertDialogCancel>
            <AlertDialogAction
              className="bg-espresso text-cream hover:bg-caramel hover:text-espresso"
              onClick={() => {
                if (grantTarget) {
                  void patchUser(
                    grantTarget,
                    { role: "admin" },
                    {
                      title: "Admin access granted",
                      description: `${grantTarget.fullName} is now an admin.`,
                    }
                  );
                }
              }}
            >
              Grant access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => !open && setDeactivateTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate account?</AlertDialogTitle>
            <AlertDialogDescription>
              {deactivateTarget
                ? `${deactivateTarget.fullName} will be signed out everywhere and won't be able to sign in until reactivated. Their order history stays untouched.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep active</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (deactivateTarget) {
                  void patchUser(
                    deactivateTarget,
                    { isActive: false },
                    {
                      title: "Account deactivated",
                      description: `${deactivateTarget.fullName}'s sessions were revoked.`,
                    }
                  );
                }
              }}
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ------------------------------- main view --------------------------------- */

export function AdminDashboard() {
  const { user, loading, allowed } = useRequireRole("admin");
  if (loading) return <LoadingBlock label="Opening the command center…" />;
  if (!allowed || !user) return null;

  return (
    <PageShell>
      <DashboardHeading
        eyebrow="COMMAND CENTER"
        title="Admin Dashboard"
        description="Sales, menu and people — the whole shop at a glance."
      />

      <Tabs defaultValue="overview" className="gap-6">
        <TabsList className="h-auto w-full justify-start gap-1 rounded-full border border-espresso/15 bg-card p-1 sm:w-fit">
          <TabsTrigger value="overview" className="rounded-full px-4 py-1.5 data-[state=active]:bg-espresso data-[state=active]:text-cream data-[state=active]:shadow-none">
            Overview
          </TabsTrigger>
          <TabsTrigger value="orders" className="rounded-full px-4 py-1.5 data-[state=active]:bg-espresso data-[state=active]:text-cream data-[state=active]:shadow-none">
            Orders
          </TabsTrigger>
          <TabsTrigger value="products" className="rounded-full px-4 py-1.5 data-[state=active]:bg-espresso data-[state=active]:text-cream data-[state=active]:shadow-none">
            Products
          </TabsTrigger>
          <TabsTrigger value="users" className="rounded-full px-4 py-1.5 data-[state=active]:bg-espresso data-[state=active]:text-cream data-[state=active]:shadow-none">
            Users
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab />
        </TabsContent>
        <TabsContent value="orders">
          <OrdersTab />
        </TabsContent>
        <TabsContent value="products">
          <ProductsTab />
        </TabsContent>
        <TabsContent value="users">
          <UsersTab currentUserId={user.id} />
        </TabsContent>
      </Tabs>
    </PageShell>
  );
}
