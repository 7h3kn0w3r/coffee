"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Minus, Plus, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  LoadingBlock,
  PageShell,
  ProductCard,
} from "@/components/coffee/shared";
import { useToast } from "@/hooks/use-toast";
import { api, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/format";
import { navigate } from "@/lib/router";
import { useCartStore } from "@/store/cart";
import type { Product } from "@/lib/types";

const MIN_QUANTITY = 1;
const MAX_QUANTITY = 20;

export function ProductView({ productId }: { productId: string }) {
  const { toast } = useToast();
  const addToCart = useCartStore((s) => s.add);

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(MIN_QUANTITY);

  // Reset all view state when navigating to a different product
  // (render-time adjustment — the recommended alternative to an effect).
  const [prevProductId, setPrevProductId] = useState(productId);
  if (productId !== prevProductId) {
    setPrevProductId(productId);
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    setProduct(null);
    setRelated([]);
    setQuantity(MIN_QUANTITY);
  }

  useEffect(() => {
    let cancelled = false;
    api<{ product: Product }>(`/api/products/${productId}`)
      .then(async (data) => {
        if (cancelled) return;
        setProduct(data.product);
        setLoading(false);
        try {
          const rel = await api<{ products: Product[] }>(
            `/api/products?category=${encodeURIComponent(data.product.category)}`
          );
          if (!cancelled) {
            setRelated(rel.products.filter((p) => p.id !== productId).slice(0, 3));
          }
        } catch {
          /* related products are decorative — ignore failures */
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoading(false);
        if (err instanceof ApiClientError && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(
            err instanceof ApiClientError
              ? err.message
              : "We couldn't load this drink. Please try again."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [productId]);

  const handleAdd = () => {
    if (!product || !product.isAvailable) return;
    addToCart(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
      },
      quantity
    );
    toast({
      title: "Added to your cart",
      description: `${quantity} × ${product.name} is ready when you are.`,
    });
  };

  if (notFound) {
    return (
      <PageShell>
        <div className="mt-8">
          <EmptyState
            title="This pour has vanished"
            description="We couldn't find that drink on the menu — it may have been retired. The rest of the board is still here though."
            actionLabel="Back to menu"
            onAction={() => navigate("/menu")}
          />
        </div>
      </PageShell>
    );
  }

  if (loadError) {
    return (
      <PageShell>
        <div className="mt-8">
          <EmptyState
            title="Something spilled"
            description={loadError}
            actionLabel="Back to menu"
            onAction={() => navigate("/menu")}
          />
        </div>
      </PageShell>
    );
  }

  if (loading || !product) {
    return (
      <PageShell>
        <LoadingBlock label="Grinding the details…" />
      </PageShell>
    );
  }

  const soldOut = !product.isAvailable;

  return (
    <PageShell>
      <Button
        variant="ghost"
        onClick={() => navigate("/menu")}
        className="-ml-2 min-h-11 gap-1.5 px-3 text-coffee hover:text-espresso"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to menu
      </Button>

      <div className="mt-6 grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
        {/* Image */}
        <div
          className="blob-hover relative border-2 border-espresso/80 bg-cream-dark/40 p-3"
          style={{ borderRadius: "var(--blob)" }}
        >
          { }
          <img
            src={product.imageUrl || "/images/products/signature-latte.png"}
            alt={`${product.name} — ${product.category} at 7h3kn0w3r Coffee`}
            className="aspect-square w-full object-cover"
            style={{ borderRadius: "42% 58% 46% 54% / 48% 44% 56% 52%" }}
          />
          {soldOut ? (
            <span
              className="absolute inset-0 grid place-items-center bg-espresso/50"
              style={{ borderRadius: "var(--blob)" }}
            >
              <span className="rotate-[-6deg] rounded-lg border-2 border-caramel bg-espresso/90 px-4 py-1.5 font-display text-sm font-bold uppercase tracking-widest text-caramel">
                Sold out
              </span>
            </span>
          ) : null}
        </div>

        {/* Details */}
        <div className="flex flex-col">
          <span className="text-xs font-semibold uppercase tracking-[0.22em] text-caramel-dark">
            {product.category}
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight text-espresso sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-4 font-display text-3xl font-bold text-espresso">
            {formatMoney(product.price)}
          </p>
          <p className="mt-5 leading-relaxed text-coffee/85">{product.description}</p>

          {soldOut ? (
            <Badge
              variant="outline"
              className="mt-6 w-fit border-rose-300 bg-rose-50 px-3 py-1.5 text-rose-800"
            >
              Sold out — check back soon
            </Badge>
          ) : null}

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <div
              className="flex items-center gap-1 self-start rounded-full border-2 border-espresso/80 bg-card p-1"
              role="group"
              aria-label={`Quantity of ${product.name}`}
            >
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(MIN_QUANTITY, q - 1))}
                disabled={quantity <= MIN_QUANTITY}
                className="grid size-11 cursor-pointer place-items-center rounded-full text-espresso transition-colors hover:bg-espresso/10 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                <Minus className="size-4" aria-hidden />
              </button>
              <span
                className="w-10 text-center font-display text-lg font-bold text-espresso"
                aria-live="polite"
              >
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(MAX_QUANTITY, q + 1))}
                disabled={quantity >= MAX_QUANTITY}
                className="grid size-11 cursor-pointer place-items-center rounded-full text-espresso transition-colors hover:bg-espresso/10 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </div>

            <Button
              onClick={handleAdd}
              disabled={soldOut}
              className="min-h-11 flex-1 bg-espresso px-6 text-cream hover:bg-caramel hover:text-espresso"
            >
              <ShoppingBag className="size-4" aria-hidden />
              {soldOut ? "Sold out" : `Add to cart · ${formatMoney(product.price * quantity)}`}
            </Button>
          </div>
          <p className="mt-4 text-xs text-coffee/60">Up to 20 per order line.</p>
        </div>
      </div>

      {/* Related */}
      {related.length > 0 ? (
        <section className="mt-16 sm:mt-20" aria-labelledby="related-heading">
          <h2
            id="related-heading"
            className="font-display text-2xl font-bold text-espresso sm:text-3xl"
          >
            You might also like
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      ) : null}
    </PageShell>
  );
}
