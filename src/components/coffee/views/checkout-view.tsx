"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Copy, Loader2, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useSession } from "@/components/session-provider";
import {
  EmptyState,
  LoadingBlock,
  PageShell,
  SectionHeading,
} from "@/components/coffee/shared";
import { useToast } from "@/hooks/use-toast";
import { api, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/format";
import { navigate } from "@/lib/router";
import { cartCount, cartTotal, useCartStore } from "@/store/cart";
import type { OrderStatus } from "@/lib/types";

interface PlacedOrder {
  trackingRef: string;
  totalAmount: number;
  status: OrderStatus;
}

const THUMB_RADIUS = "44% 56% 40% 60% / 52% 42% 58% 48%";

export function CheckoutView() {
  const { user, loading } = useSession();
  const { toast } = useToast();
  const items = useCartStore((s) => s.items);
  const clear = useCartStore((s) => s.clear);

  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);

  // Auth guard — bounce guests to the login page with a return path.
  useEffect(() => {
    if (loading || user) return;
    toast({
      title: "Sign in to place your order",
      description: "Your cart will be waiting when you get back.",
    });
    navigate("/login?next=/checkout");
  }, [loading, user, toast]);

  if (loading) {
    return <LoadingBlock label="Setting up your order…" />;
  }
  if (!user) return null;

  const total = cartTotal(items);
  const count = cartCount(items);

  const placeOrder = async () => {
    if (submitting || items.length === 0) return;
    setSubmitting(true);
    try {
      const data = await api<{ order: PlacedOrder }>("/api/orders", {
        method: "POST",
        body: {
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        },
      });
      clear();
      setPlaced(data.order);
      toast({
        title: "Order placed!",
        description: "We're getting your cup started.",
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 409 && err.code === "DUPLICATE_ORDER") {
          toast({
            title: "This order was just submitted",
            description: "Check “My Orders” to track it.",
          });
          navigate("/customer");
          return;
        }
        if (err.status === 422) {
          toast({
            title: "Something's off with your cart",
            description: err.message,
            variant: "destructive",
          });
          navigate("/cart");
          return;
        }
        toast({
          title: "Couldn't place your order",
          description: err.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Couldn't place your order",
          description: "Please try again in a moment.",
          variant: "destructive",
        });
      }
    } finally {
      setSubmitting(false);
    }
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

  /* ------------------------------ success state ----------------------------- */
  if (placed) {
    return (
      <PageShell>
        <div className="mx-auto mt-8 max-w-xl">
          <div
            className="border-2 border-caramel bg-card p-6 text-center sm:p-10"
            style={{ borderRadius: "var(--blob)" }}
          >
            <CheckCircle2 className="mx-auto size-12 text-caramel" aria-hidden />
            <h1 className="mt-4 font-display text-3xl font-bold text-espresso">
              Order placed!
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-coffee/80">
              We&apos;ve sent your order to the bar. Keep this reference handy —
              it&apos;s how you follow your cup.
            </p>

            <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-espresso/40 bg-cream/60 px-4 py-3">
              <span className="font-mono text-lg font-semibold uppercase tracking-wider text-espresso">
                {placed.trackingRef}
              </span>
              <button
                type="button"
                onClick={() => void copyReference(placed.trackingRef)}
                className="grid size-11 cursor-pointer place-items-center rounded-full text-coffee transition-colors hover:bg-espresso/10 hover:text-espresso"
                aria-label="Copy tracking reference"
              >
                <Copy className="size-4" aria-hidden />
              </button>
            </div>

            <p className="mt-4 text-sm text-coffee/70">
              Total:{" "}
              <span className="font-semibold text-espresso">
                {formatMoney(placed.totalAmount)}
              </span>{" "}
              · Status: <span className="font-semibold text-espresso capitalize">{placed.status}</span>
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button
                onClick={() => navigate(`/track?ref=${placed.trackingRef}`)}
                className="min-h-11 bg-espresso px-6 text-cream hover:bg-caramel hover:text-espresso"
              >
                Track this order
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/menu")}
                className="min-h-11 border-espresso/30 bg-card px-6 hover:bg-espresso/5"
              >
                Back to menu
              </Button>
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  /* ------------------------------ empty cart state --------------------------- */
  if (items.length === 0) {
    return (
      <PageShell>
        <SectionHeading outline="CHECKOUT" title="Almost there" />
        <div className="mt-12">
          <EmptyState
            icon={<ShoppingBag className="size-10" />}
            title="Your cart is empty"
            description="Add a pour or two before checking out — good things are on the board."
            actionLabel="Browse the menu"
            onAction={() => navigate("/menu")}
          />
        </div>
      </PageShell>
    );
  }

  /* -------------------------------- main view -------------------------------- */
  return (
    <PageShell>
      <SectionHeading outline="CHECKOUT" title="Almost there" />

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-12">
        {/* Review */}
        <section aria-labelledby="review-heading">
          <h2 id="review-heading" className="font-display text-2xl font-bold text-espresso">
            Review your order
          </h2>
          <ul className="mt-6 flex flex-col gap-4">
            {items.map((item) => (
              <li
                key={item.productId}
                className="flex items-center justify-between gap-4 border-2 border-espresso/80 bg-card p-4"
                style={{ borderRadius: "var(--blob)" }}
              >
                <div className="flex min-w-0 items-center gap-4">
                  { }
                  <img
                    src={item.imageUrl || "/images/products/signature-latte.png"}
                    alt={item.name}
                    className="size-14 shrink-0 border border-espresso/10 bg-cream-dark/40 object-cover"
                    style={{ borderRadius: THUMB_RADIUS }}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display font-semibold text-espresso">
                      {item.name}
                    </p>
                    <p className="text-sm text-coffee/70">
                      {formatMoney(item.price)} × {item.quantity}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-display font-bold text-espresso">
                  {formatMoney(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div
            className="mt-6 border-2 border-espresso/80 bg-cream/50 p-5"
            style={{ borderRadius: "var(--blob)" }}
          >
            <div className="flex justify-between text-sm text-coffee/80">
              <span>Items</span>
              <span>
                {count} {count === 1 ? "item" : "items"}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-display text-lg font-semibold text-espresso">Total</span>
              <span className="font-display text-2xl font-bold text-espresso">
                {formatMoney(total)}
              </span>
            </div>
          </div>
        </section>

        {/* Place order */}
        <aside aria-label="Place your order">
          <div
            className="border-2 border-espresso/80 bg-card p-6"
            style={{ borderRadius: "var(--blob)" }}
          >
            <h2 className="font-display text-2xl font-bold text-espresso">Almost there</h2>
            <p className="mt-3 text-sm text-coffee/80">
              Brewing for{" "}
              <span className="font-semibold text-espresso">
                {user.fullName.split(" ")[0]}
              </span>
            </p>
            <p className="text-sm text-coffee/70">{user.email}</p>
            <Separator className="my-4 bg-espresso/15" />
            <div className="flex items-baseline justify-between">
              <span className="font-medium text-coffee">Total</span>
              <span className="font-display text-2xl font-bold text-espresso">
                {formatMoney(total)}
              </span>
            </div>
            <Button
              onClick={() => void placeOrder()}
              disabled={submitting || items.length === 0}
              className="mt-6 min-h-11 w-full bg-espresso text-cream hover:bg-caramel hover:text-espresso"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Placing your order…
                </>
              ) : (
                "Place order"
              )}
            </Button>
            <p className="mt-3 text-center text-xs text-coffee/60">
              You&apos;ll get a tracking reference instantly.
            </p>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
