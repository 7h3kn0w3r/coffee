"use client";

import { useEffect, useMemo, useState } from "react";
import { Coffee, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  CardSkeletonGrid,
  EmptyState,
  PageShell,
  ProductCard,
  SectionHeading,
} from "@/components/coffee/shared";
import { api } from "@/lib/api-client";
import { useHashRoute } from "@/lib/router";
import { PRODUCT_CATEGORIES, type Product } from "@/lib/types";

const ALL_CATEGORY = "All";

export function MenuView() {
  const route = useHashRoute();
  const routeCategory = route.query.get("category");

  const [category, setCategory] = useState<string>(routeCategory ?? ALL_CATEGORY);
  const [lastRouteCategory, setLastRouteCategory] = useState(routeCategory);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Sync the category whenever the ?category= query changes
  // (render-time adjustment — no effect needed).
  if (routeCategory !== lastRouteCategory) {
    setLastRouteCategory(routeCategory);
    setCategory(routeCategory ?? ALL_CATEGORY);
  }

  // Debounce the search box.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim().toLowerCase()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    api<{ products: Product[] }>("/api/products")
      .then((data) => {
        if (cancelled) return;
        setProducts(data.products);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("We couldn't load the menu just now. Please try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const categories = useMemo<string[]>(() => {
    if (!products) return [ALL_CATEGORY];
    const present = new Set(products.map((p) => p.category));
    const ordered: string[] = PRODUCT_CATEGORIES.filter((c) => present.has(c));
    for (const product of products) {
      if (!ordered.includes(product.category)) ordered.push(product.category);
    }
    return [ALL_CATEGORY, ...ordered];
  }, [products]);

  const filtered = useMemo<Product[]>(() => {
    if (!products) return [];
    return products.filter((product) => {
      const matchesCategory = category === ALL_CATEGORY || product.category === category;
      const matchesSearch =
        !search ||
        product.name.toLowerCase().includes(search) ||
        product.description.toLowerCase().includes(search);
      return matchesCategory && matchesSearch;
    });
  }, [products, category, search]);

  const clearFilters = () => {
    setCategory(ALL_CATEGORY);
    setSearchInput("");
  };

  return (
    <PageShell>
      <SectionHeading outline="MENU" title="Explore every cup" />
      <p className="mt-5 max-w-2xl text-sm leading-relaxed text-coffee/80 sm:text-base">
        Every pour on our board — from slow-steeped cold brews to fresh-baked
        pastries. Filter by mood, or search for an old favourite.
      </p>

      {/* Filters */}
      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter by category"
        >
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`min-h-11 cursor-pointer rounded-full px-5 text-sm font-medium transition-colors ${
                category === c
                  ? "bg-espresso text-cream"
                  : "border border-espresso/25 bg-card text-coffee hover:border-espresso/50 hover:text-espresso"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-coffee/50"
            aria-hidden
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search the menu…"
            aria-label="Search products by name or description"
            className="min-h-11 border-espresso/25 bg-card pl-9 text-base sm:text-sm"
          />
        </div>
      </div>

      {/* Results */}
      <div className="mt-10">
        {error ? (
          <EmptyState
            icon={<Coffee className="size-10" />}
            title="The grinder jammed"
            description={error}
            actionLabel="Try again"
            onAction={() => setReloadToken((t) => t + 1)}
          />
        ) : products === null ? (
          <CardSkeletonGrid count={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Nothing brewing here"
            description="No cups match that search. Try a different keyword, or clear the filters and browse the whole board."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        ) : (
          <>
            <p className="mb-6 text-sm font-medium text-coffee/70" aria-live="polite">
              Showing {filtered.length} of {products.length} pours
            </p>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
