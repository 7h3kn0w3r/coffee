"use client";

import { ArrowRight, Loader2, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useSession } from "@/components/session-provider";
import {
  EmptyState,
  PageShell,
  SectionHeading,
} from "@/components/coffee/shared";
import { useToast } from "@/hooks/use-toast";
import { formatMoney } from "@/lib/format";
import { navigate } from "@/lib/router";
import { cartCount, cartTotal, useCartStore } from "@/store/cart";

const MAX_PER_LINE = 50;
const THUMB_RADIUS = "44% 56% 40% 60% / 52% 42% 58% 48%";

export function CartView() {
  const { toast } = useToast();
  const { user, loading } = useSession();
  const items = useCartStore((s) => s.items);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const remove = useCartStore((s) => s.remove);

  const total = cartTotal(items);
  const count = cartCount(items);

  const handleCheckout = () => {
    if (loading) return;
    if (!user) {
      toast({
        title: "Sign in to place your order",
        description: "Your cart will be waiting when you get back.",
      });
      navigate("/login?next=/checkout");
      return;
    }
    navigate("/checkout");
  };

  if (items.length === 0) {
    return (
      <PageShell>
        <SectionHeading outline="CART" title="Your selection" />
        <div className="mt-12">
          <EmptyState
            icon={<ShoppingBag className="size-10" />}
            title="Your cart is empty"
            description="No cups selected yet — the menu is full of things worth discovering."
            actionLabel="Browse the menu"
            onAction={() => navigate("/menu")}
          />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <SectionHeading outline="CART" title="Your selection" />

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_360px] lg:gap-12">
        {/* Line items */}
        <ul className="flex flex-col gap-5">
          {items.map((item) => (
            <li
              key={item.productId}
              className="blob-hover flex flex-col gap-4 border-2 border-espresso/80 bg-card p-4 sm:flex-row sm:items-center"
              style={{ borderRadius: "var(--blob)" }}
            >
              { }
              <img
                src={item.imageUrl || "/images/products/signature-latte.png"}
                alt={item.name}
                className="size-20 shrink-0 border border-espresso/10 bg-cream-dark/40 object-cover"
                style={{ borderRadius: THUMB_RADIUS }}
              />

              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => navigate(`/product/${item.productId}`)}
                  className="cursor-pointer text-left font-display text-lg font-semibold leading-snug text-espresso hover:text-coffee"
                >
                  {item.name}
                </button>
                <p className="mt-0.5 text-sm text-coffee/70">
                  {formatMoney(item.price)} each
                </p>
                <p className="mt-1 font-display text-lg font-bold text-espresso sm:hidden">
                  {formatMoney(item.price * item.quantity)}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <div
                  className="flex items-center gap-1 rounded-full border border-espresso/25 bg-cream/60 p-1"
                  role="group"
                  aria-label={`Quantity of ${item.name}`}
                >
                  <button
                    type="button"
                    onClick={() => setQuantity(item.productId, item.quantity - 1)}
                    className="grid size-11 cursor-pointer place-items-center rounded-full text-espresso transition-colors hover:bg-espresso/10"
                    aria-label={`Decrease quantity of ${item.name}`}
                  >
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold text-espresso">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity(item.productId, Math.min(MAX_PER_LINE, item.quantity + 1))
                    }
                    className="grid size-11 cursor-pointer place-items-center rounded-full text-espresso transition-colors hover:bg-espresso/10"
                    aria-label={`Increase quantity of ${item.name}`}
                  >
                    <Plus className="size-4" aria-hidden />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span className="hidden font-display text-lg font-bold text-espresso sm:block">
                    {formatMoney(item.price * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(item.productId)}
                    className="grid size-11 cursor-pointer place-items-center rounded-full text-coffee/60 transition-colors hover:bg-rose-50 hover:text-rose-700"
                    aria-label={`Remove ${item.name} from cart`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {/* Summary */}
        <aside className="h-fit lg:sticky lg:top-24" aria-label="Order summary">
          <div
            className="border-2 border-espresso/80 bg-card p-6"
            style={{ borderRadius: "var(--blob)" }}
          >
            <h2 className="font-display text-xl font-bold text-espresso">Order summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-coffee/80">
                <dt>Items</dt>
                <dd>
                  {count} {count === 1 ? "item" : "items"}
                </dd>
              </div>
              {items.map((item) => (
                <div key={item.productId} className="flex justify-between gap-4 text-coffee/80">
                  <dt className="min-w-0 truncate">
                    {item.name} × {item.quantity}
                  </dt>
                  <dd className="shrink-0">{formatMoney(item.price * item.quantity)}</dd>
                </div>
              ))}
            </dl>
            <Separator className="my-4 bg-espresso/15" />
            <div className="flex items-baseline justify-between">
              <span className="font-display text-lg font-semibold text-espresso">Total</span>
              <span className="font-display text-2xl font-bold text-espresso">
                {formatMoney(total)}
              </span>
            </div>
            <p className="mt-3 text-xs text-coffee/60">Prices are confirmed at checkout.</p>
            <Button
              onClick={handleCheckout}
              disabled={loading}
              className="mt-6 min-h-11 w-full bg-espresso text-cream hover:bg-caramel hover:text-espresso"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden /> One moment…
                </>
              ) : (
                <>
                  Proceed to checkout
                  <ArrowRight className="size-4" aria-hidden />
                </>
              )}
            </Button>
            <button
              type="button"
              onClick={() => navigate("/menu")}
              className="mt-4 w-full cursor-pointer text-center text-sm font-medium text-coffee underline-offset-4 hover:text-espresso hover:underline"
            >
              ← Continue shopping
            </button>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
