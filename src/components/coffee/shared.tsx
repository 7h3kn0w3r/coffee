"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Coffee, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/format";
import { navigate } from "@/lib/router";
import { useCartStore } from "@/store/cart";
import type { OrderStatus, Product } from "@/lib/types";

/* ------------------------------ status badge ------------------------------ */

const STATUS_STYLES: Record<OrderStatus, { label: string; className: string; dot: string }> = {
  pending: {
    label: "Pending",
    className: "bg-amber-100 text-amber-900 border-amber-300",
    dot: "bg-amber-500",
  },
  preparing: {
    label: "Preparing",
    className: "bg-orange-100 text-orange-900 border-orange-300",
    dot: "bg-orange-500",
  },
  ready: {
    label: "Ready",
    className: "bg-teal-100 text-teal-900 border-teal-300",
    dot: "bg-teal-500",
  },
  completed: {
    label: "Completed",
    className: "bg-green-100 text-green-900 border-green-300",
    dot: "bg-green-600",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-rose-100 text-rose-900 border-rose-300",
    dot: "bg-rose-500",
  },
};

export function StatusBadge({ status, className = "" }: { status: OrderStatus; className?: string }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.pending;
  return (
    <Badge
      variant="outline"
      className={`gap-1.5 font-medium capitalize ${s.className} ${className}`}
    >
      <span className={`size-1.5 rounded-full ${s.dot}`} aria-hidden />
      {s.label}
    </Badge>
  );
}

/* --------------------------- section heading ------------------------------ */

/** Giant outlined heading with the small overlay label — original design signature. */
export function SectionHeading({
  outline,
  title,
  dark = false,
  className = "",
}: {
  outline: string;
  title: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`heading-outline select-none text-[13vw] leading-none sm:text-7xl lg:text-8xl ${className}`}
      style={dark ? { WebkitTextStroke: "1.5px rgb(245 239 230 / 0.25)" } : undefined}
      aria-label={title}
      role="heading"
      aria-level={2}
    >
      {outline}
      <span
        className={`font-sans text-base font-semibold tracking-[0.25em] uppercase sm:text-xl ${dark ? "text-cream" : "text-espresso"}`}
      >
        {title}
      </span>
    </div>
  );
}

/* ------------------------------ reveal on scroll --------------------------- */

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${visible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* --------------------------------- states --------------------------------- */

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  dark = false,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  dark?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-14 text-center ${
        dark ? "border-cream/25 bg-espresso-deep/40" : "border-espresso/15 bg-cream/60"
      }`}
    >
      <div className={dark ? "text-caramel" : "text-coffee"}>{icon ?? <Coffee className="size-10" />}</div>
      <h3 className={`font-display text-xl font-semibold ${dark ? "text-cream" : "text-espresso"}`}>
        {title}
      </h3>
      {description ? (
        <p className={`max-w-sm text-sm ${dark ? "text-cream/70" : "text-coffee/80"}`}>{description}</p>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          onClick={onAction}
          className="mt-2 bg-espresso text-cream hover:bg-coffee"
          size="sm"
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export function LoadingBlock({ label = "Brewing…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-coffee" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function CardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-espresso/10 bg-card p-4">
          <Skeleton className="aspect-square w-full rounded-xl" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ product card ------------------------------- */

export function ProductCard({ product }: { product: Product }) {
  const soldOut = !product.isAvailable;
  return (
    <article
      className={`group blob-hover relative flex flex-col overflow-hidden border-2 border-espresso/80 bg-card transition-all duration-300 hover:-translate-y-1 hover:border-dashed hover:shadow-[0_18px_40px_-18px_rgb(43_27_22/0.45)] ${
        soldOut ? "opacity-75" : ""
      }`}
      style={{ borderRadius: "var(--blob)" }}
    >
      <button
        onClick={() => navigate(`/product/${product.id}`)}
        className="relative block aspect-square w-full cursor-pointer overflow-hidden"
        style={{ borderRadius: "calc(var(--blob) * 0.9)" }}
        aria-label={`View details for ${product.name}`}
      >
        <img
          src={product.imageUrl || "/images/products/signature-latte.png"}
          alt={product.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {soldOut ? (
          <span className="absolute inset-0 grid place-items-center bg-espresso/55">
            <span className="rotate-[-6deg] rounded-lg border-2 border-caramel bg-espresso/90 px-4 py-1.5 font-display text-sm font-bold uppercase tracking-widest text-caramel">
              Sold out
            </span>
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col gap-1.5 p-4 pt-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-caramel-dark">
          {product.category}
        </span>
        <button
          onClick={() => navigate(`/product/${product.id}`)}
          className="cursor-pointer text-left font-display text-lg font-semibold leading-snug text-espresso hover:text-coffee"
        >
          {product.name}
        </button>
        <p className="line-clamp-2 text-sm leading-relaxed text-coffee/80">{product.description}</p>
        <div className="mt-auto flex items-center justify-between pt-3">
          <span className="font-display text-xl font-bold text-espresso">
            {formatMoney(product.price)}
          </span>
          <AddToCartButton product={product} />
        </div>
      </div>
    </article>
  );
}

export function AddToCartButton({
  product,
  size = "sm",
}: {
  product: Product;
  size?: "sm" | "default";
}) {
  const [justAdded, setJustAdded] = useState(false);
  const add = useCartStore((s) => s.add);

  const handle = () => {
    if (!product.isAvailable) return;
    add(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
      },
      1
    );
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <Button
      size={size === "sm" ? "sm" : "default"}
      onClick={handle}
      disabled={!product.isAvailable}
      aria-label={`Add ${product.name} to cart`}
      className={
        justAdded
          ? "bg-green-700 text-cream hover:bg-green-700"
          : "bg-espresso text-cream hover:bg-caramel hover:text-espresso"
      }
    >
      {justAdded ? "Added ✓" : "Add to cart"}
    </Button>
  );
}

/* ------------------------------ misc helpers ------------------------------- */

export function PageShell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-7xl px-4 pb-16 pt-24 sm:px-6 lg:px-8 ${className}`}>
      {children}
    </div>
  );
}

export function DashboardHeading({
  eyebrow,
  title,
  description,
  dark = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  dark?: boolean;
}) {
  return (
    <header className="mb-8">
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-caramel">{eyebrow}</p>
      <h1
        className={`mt-2 font-display text-3xl font-bold sm:text-4xl ${dark ? "text-cream" : "text-espresso"}`}
      >
        {title}
      </h1>
      {description ? (
        <p className={`mt-2 max-w-2xl text-sm ${dark ? "text-cream/70" : "text-coffee/85"}`}>
          {description}
        </p>
      ) : null}
    </header>
  );
}
