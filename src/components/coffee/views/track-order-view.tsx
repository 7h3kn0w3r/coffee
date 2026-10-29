"use client";

import { Fragment, useCallback, useEffect, useState, type FormEvent } from "react";
import { Ban, Check, Copy, Loader2, PackageSearch, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  LoadingBlock,
  PageShell,
  SectionHeading,
  StatusBadge,
} from "@/components/coffee/shared";
import { useToast } from "@/hooks/use-toast";
import { api, ApiClientError } from "@/lib/api-client";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useHashRoute } from "@/lib/router";
import type { OrderStatus, TrackedOrder } from "@/lib/types";

const TIMELINE_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: "pending", label: "Pending" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "completed", label: "Completed" },
];

const ACTIVE_STATUSES: OrderStatus[] = ["pending", "preparing", "ready"];
const POLL_INTERVAL_MS = 10_000;

/** Horizontal Pending → Preparing → Ready → Completed progress track. */
function StatusTimeline({ status }: { status: OrderStatus }) {
  const current = TIMELINE_STEPS.findIndex((step) => step.key === status);

  return (
    <div
      className="grid items-center gap-y-2"
      style={{ gridTemplateColumns: "auto 1fr auto 1fr auto 1fr auto" }}
      role="list"
      aria-label={`Order progress: ${TIMELINE_STEPS[current]?.label ?? status}`}
    >
      {TIMELINE_STEPS.map((step, i) => (
        <Fragment key={step.key}>
          {i > 0 ? (
            <span
              className={`mx-1 h-0.5 min-w-2 rounded-full sm:mx-2 ${
                i <= current ? "bg-espresso" : "bg-espresso/15"
              }`}
              aria-hidden
            />
          ) : null}
          <span
            role="listitem"
            aria-label={`${step.label}${i === current ? " (current)" : i < current ? " (done)" : ""}`}
            className={`grid size-9 place-items-center rounded-full border-2 font-display text-sm font-bold sm:size-10 ${
              i < current
                ? "border-espresso bg-espresso text-cream"
                : i === current
                  ? "animate-live border-espresso bg-espresso text-cream"
                  : "border-espresso/25 bg-cream-dark/60 text-coffee/50"
            }`}
          >
            {i < current ? <Check className="size-4" aria-hidden /> : i + 1}
          </span>
        </Fragment>
      ))}
      {TIMELINE_STEPS.map((step, i) => (
        <span
          key={`${step.key}-label`}
          style={{ gridColumn: i * 2 + 1 }}
          className={`text-center text-[11px] font-semibold uppercase tracking-wide sm:text-xs ${
            i <= current ? "text-espresso" : "text-coffee/50"
          }`}
        >
          {step.label}
        </span>
      ))}
    </div>
  );
}

export function TrackOrderView() {
  const route = useHashRoute();
  const { toast } = useToast();

  const [reference, setReference] = useState(
    () => route.query.get("ref")?.toUpperCase() ?? ""
  );
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const runTrack = useCallback(
    async (ref: string) => {
      const clean = ref.trim().toUpperCase();
      if (!clean) return;
      setSearching(true);
      setNotFound(false);
      try {
        const data = await api<{ order: TrackedOrder }>("/api/orders/track", {
          method: "POST",
          body: { reference: clean },
        });
        setTracked(data.order);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          setTracked(null);
          setNotFound(true);
        } else {
          toast({
            title: "Couldn't look that up",
            description:
              err instanceof ApiClientError
                ? err.message
                : "Please try again in a moment.",
            variant: "destructive",
          });
        }
      } finally {
        setSearching(false);
      }
    },
    [toast]
  );

  // Prefill + auto-submit when arriving with ?ref= in the hash.
  useEffect(() => {
    const ref = route.query.get("ref");
    if (ref) void runTrack(ref.toUpperCase());
  }, [runTrack, route]);

  // While the order is still being worked on, refresh it every 10 seconds
  // (skipped while the tab is hidden).
  useEffect(() => {
    if (!tracked || !ACTIVE_STATUSES.includes(tracked.status)) return;
    const ref = tracked.trackingRef;
    const intervalId = window.setInterval(() => {
      if (document.hidden) return;
      void runTrack(ref);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [tracked, runTrack]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runTrack(reference);
  };

  const copyReference = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      toast({ title: "Reference copied", description: ref });
    } catch {
      toast({
        title: "Couldn't copy",
        description: "Select the reference text to copy it manually.",
        variant: "destructive",
      });
    }
  };

  const isActive = tracked !== null && ACTIVE_STATUSES.includes(tracked.status);

  return (
    <PageShell>
      <SectionHeading outline="TRACK" title="Where's my cup?" />
      <p className="mt-5 max-w-xl text-sm leading-relaxed text-coffee/80 sm:text-base">
        Enter the tracking reference from your order confirmation.
      </p>

      {/* Lookup form */}
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <PackageSearch
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-coffee/50"
            aria-hidden
          />
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase())}
            placeholder="7H3-XXXXXXXX"
            aria-label="Tracking reference"
            className="min-h-11 border-espresso/25 bg-card pl-9 font-mono text-base uppercase tracking-wider sm:text-sm"
          />
        </div>
        <Button
          type="submit"
          disabled={searching}
          className="min-h-11 bg-espresso px-6 text-cream hover:bg-caramel hover:text-espresso"
        >
          {searching ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Tracking…
            </>
          ) : (
            <>
              <Search className="size-4" aria-hidden />
              Track
            </>
          )}
        </Button>
      </form>

      {/* Result */}
      <div className="mt-10">
        {searching && !tracked ? (
          <LoadingBlock label="Checking the bar…" />
        ) : notFound ? (
          <EmptyState
            icon={<PackageSearch className="size-10" />}
            title="No order found"
            description="Double-check the reference — it looks like 7H3-XXXXXXXX and lives on your order confirmation."
          />
        ) : tracked ? (
          <section
            className="border-2 border-espresso/80 bg-card p-6 sm:p-8"
            style={{ borderRadius: "var(--blob)" }}
            aria-label="Tracked order details"
          >
            <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-caramel-dark">
                  Tracking reference
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="font-mono text-xl font-bold tracking-wider text-espresso">
                    {tracked.trackingRef}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyReference(tracked.trackingRef)}
                    className="grid size-11 cursor-pointer place-items-center rounded-full text-coffee/70 transition-colors hover:bg-espresso/10 hover:text-espresso"
                    aria-label="Copy tracking reference"
                  >
                    <Copy className="size-4" aria-hidden />
                  </button>
                </div>
                <p className="mt-2 text-sm text-coffee/80">
                  For <span className="font-semibold text-espresso">{tracked.customerFirstName}</span>
                </p>
              </div>
              <div className="flex flex-col items-start gap-1.5 sm:items-end">
                <StatusBadge status={tracked.status} />
                <p className="text-xs text-coffee/60">
                  Placed {formatDateTime(tracked.createdAt)}
                </p>
                <p className="text-xs text-coffee/60">
                  Updated {formatDateTime(tracked.updatedAt)}
                </p>
              </div>
            </header>

            {/* Progress */}
            <div className="mt-8">
              {tracked.status === "cancelled" ? (
                <div
                  role="alert"
                  className="flex items-center gap-3 rounded-xl border-2 border-rose-300 bg-rose-50 p-4 text-rose-800"
                >
                  <Ban className="size-5 shrink-0" aria-hidden />
                  <div>
                    <p className="font-display font-bold">This order was cancelled</p>
                    <p className="text-sm">
                      If that&apos;s a surprise, come see us — we&apos;ll sort it out.
                    </p>
                  </div>
                </div>
              ) : (
                <StatusTimeline status={tracked.status} />
              )}
            </div>

            {/* Items */}
            <ul className="mt-8 flex flex-col gap-3">
              {tracked.items.map((item) => (
                <li
                  key={item.productName}
                  className="flex items-center justify-between gap-4 text-sm"
                >
                  <span className="min-w-0 truncate text-coffee">
                    {item.productName}{" "}
                    <span className="text-coffee/60">× {item.quantity}</span>
                  </span>
                  <span className="shrink-0 font-medium text-espresso">
                    {formatMoney(item.subtotal)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-baseline justify-between border-t-2 border-dashed border-espresso/20 pt-4">
              <span className="font-display text-lg font-semibold text-espresso">Total</span>
              <span className="font-display text-2xl font-bold text-espresso">
                {formatMoney(tracked.totalAmount)}
              </span>
            </div>

            {isActive ? (
              <p className="mt-6 flex items-center gap-2 text-xs text-coffee/60">
                <span
                  className="size-2 animate-live rounded-full bg-caramel"
                  aria-hidden
                />
                Live — this page refreshes itself every 10 seconds while your order is
                active.
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </PageShell>
  );
}
