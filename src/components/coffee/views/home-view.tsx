"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Clock, Coffee, PackageSearch, Star, Timer, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CardSkeletonGrid,
  ProductCard,
  Reveal,
  SectionHeading,
} from "@/components/coffee/shared";
import { api } from "@/lib/api-client";
import { navigate } from "@/lib/router";
import type { Product } from "@/lib/types";

const STRIP_ITEMS = [
  "Single-origin espresso",
  "Small-batch roasts",
  "18-hour cold brew",
  "Fresh pastries daily",
  "Decoded with care",
];

const PILLARS = [
  {
    icon: Coffee,
    title: "Single-Origin Beans",
    text: "Traceable lots from small farms, roasted in-house every week.",
  },
  {
    icon: Timer,
    title: "Slow-Bar Craft",
    text: "Weighed, poured and waited on. Nothing at our bar is rushed.",
  },
  {
    icon: Users,
    title: "Community of the Curious",
    text: "A regulars' table where good questions are always welcome.",
  },
];

const REVIEWS: Array<{
  name: string;
  since: string;
  quote: string;
  avatar: string;
}> = [
  {
    name: "Maya R.",
    since: "Regular since 2023",
    quote:
      "The Signature Latte tastes like someone finally let me in on the secret. I think about that caramel drizzle all the way home.",
    avatar: "/images/reviews/pic-1.png",
  },
  {
    name: "Daniel K.",
    since: "Regular since 2024",
    quote:
      "I ordered the Enigma Cold Brew once out of curiosity. Now they start pouring it when they see me cross the street.",
    avatar: "/images/reviews/pic-2.png",
  },
  {
    name: "Priya S.",
    since: "Regular since 2023",
    quote:
      "Velvet Flat White, no notes. The creamiest microfoam in the city, and the whole room smells like a warm hug.",
    avatar: "/images/reviews/pic-3.png",
  },
  {
    name: "Tom W.",
    since: "Regular since 2022",
    quote:
      "The Hidden Mocha is exactly my speed — dark, rich, a little mysterious. My only complaint is that everyone's finding out about it.",
    avatar: "/images/reviews/pic-4.png",
  },
];

export function HomeView() {
  const [featured, setFeatured] = useState<Product[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<{ products: Product[] }>("/api/products")
      .then((data) => {
        if (!cancelled) setFeatured(data.products.slice(0, 4));
      })
      .catch(() => {
        if (!cancelled) setFeatured([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="w-full">
      {/* ================= HERO ================= */}
      <section
        className="relative overflow-hidden bg-cream pt-28 pb-16 sm:pt-36 sm:pb-24"
        style={{
          backgroundImage: "url('/images/bg-cream.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div
          className="absolute inset-0 bg-gradient-to-b from-cream/90 via-cream/75 to-cream"
          aria-hidden
        />
        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
          {/* Left column — copy */}
          <Reveal>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-caramel-dark sm:text-sm">
                Est. for the curious
              </p>
              <h1 className="mt-4 font-display text-4xl font-bold leading-[1.08] text-espresso sm:text-5xl lg:text-6xl">
                Your Daily Dose of <em className="italic text-caramel">Discovery.</em>
              </h1>
              <p className="mt-6 max-w-lg text-base leading-relaxed text-coffee/85 sm:text-lg">
                Small-batch roasts, slow-steeped brews and pastries that vanish by noon —
                every cup we pour holds a little secret worth decoding.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  onClick={() => navigate("/menu")}
                  className="min-h-11 bg-espresso px-6 text-cream hover:bg-caramel hover:text-espresso"
                >
                  Explore the Menu
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
                <Button
                  variant="outline"
                  onClick={() => navigate("/track")}
                  className="min-h-11 border-espresso/30 bg-card px-6 hover:bg-espresso/5"
                >
                  <PackageSearch className="size-4" aria-hidden />
                  Track an Order
                </Button>
              </div>

              {/* Steam + fresh brew note */}
              <div className="mt-10 flex items-center gap-4" aria-hidden>
                <div className="relative grid size-11 place-items-center rounded-full border border-espresso/15 bg-card/70">
                  <div className="absolute -top-5 left-1/2 flex -translate-x-1/2 items-end gap-1.5">
                    <span className="h-5 w-1.5 animate-steam rounded-full bg-gradient-to-t from-cream-dark to-transparent" />
                    <span
                      className="h-6 w-1.5 animate-steam rounded-full bg-gradient-to-t from-cream-dark to-transparent"
                      style={{ animationDelay: "0.8s" }}
                    />
                    <span
                      className="h-5 w-1.5 animate-steam rounded-full bg-gradient-to-t from-cream-dark to-transparent"
                      style={{ animationDelay: "1.6s" }}
                    />
                  </div>
                  <Coffee className="size-5 text-coffee" />
                </div>
                <p className="text-sm font-medium text-coffee/75">
                  Freshly brewed, every hour we&apos;re open.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Right column — hero image */}
          <Reveal delay={120}>
            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div
                className="animate-float border-4 border-espresso/10 bg-cream-dark/50 p-3"
                style={{ borderRadius: "var(--blob)" }}
              >
                { }
                <img
                  src="/images/hero-cup.png"
                  alt="Overhead view of a signature latte with rosetta latte art"
                  className="aspect-square w-full object-cover"
                  style={{ borderRadius: "42% 58% 46% 54% / 48% 44% 56% 52%" }}
                />
              </div>

              {/* Floating mini-cards */}
              <div
                className="absolute -left-3 top-10 hidden animate-float border-2 border-espresso/80 bg-card px-4 py-3 shadow-[0_18px_40px_-18px_rgb(43_27_22/0.45)] sm:block"
                style={{ borderRadius: "var(--blob)", animationDelay: "1.2s" }}
              >
                <p className="flex items-center gap-1.5 font-display text-sm font-bold text-espresso">
                  <Star className="size-4 fill-current text-caramel" aria-hidden />
                  4.9
                </p>
                <p className="text-xs text-coffee/75">loved by locals</p>
              </div>
              <div
                className="absolute -right-2 bottom-10 hidden animate-float border-2 border-espresso/80 bg-card px-4 py-3 shadow-[0_18px_40px_-18px_rgb(43_27_22/0.45)] sm:block"
                style={{ borderRadius: "var(--blob-alt)", animationDelay: "0.6s" }}
              >
                <p className="flex items-center gap-1.5 font-display text-sm font-bold text-espresso">
                  <Clock className="size-4 text-caramel" aria-hidden />18h
                </p>
                <p className="text-xs text-coffee/75">slow-steeped cold brew</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= STRIP BAND ================= */}
      <div className="texture-dots bg-espresso py-4 text-cream">
        <div
          className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 sm:px-6 lg:px-8"
          role="list"
          aria-label="What we stand for"
        >
          {STRIP_ITEMS.map((item, i) => (
            <span
              key={item}
              role="listitem"
              className="flex items-center gap-4 text-[11px] font-medium uppercase tracking-[0.22em] sm:text-xs"
            >
              {i > 0 ? <span className="size-1.5 rounded-full bg-caramel" aria-hidden /> : null}
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* ================= FEATURED MENU ================= */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeading outline="MENU" title="Signature pours" />
          </Reveal>
          <Reveal delay={100} className="mt-10">
            {featured === null ? (
              <CardSkeletonGrid count={4} />
            ) : featured.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {featured.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : null}
            <div className="mt-10 text-center">
              <Button
                onClick={() => navigate("/menu")}
                className="min-h-11 bg-espresso px-6 text-cream hover:bg-caramel hover:text-espresso"
              >
                View the full menu
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= ABOUT ================= */}
      <section className="bg-cream-dark/40 py-16 sm:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeading outline="ABOUT" title="What makes us different" />
          </Reveal>
          <div className="mt-12 grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <Reveal>
              <div
                className="blob-hover border-2 border-espresso/80 bg-cream-dark/40 p-3"
                style={{ borderRadius: "var(--blob)" }}
              >
                { }
                <img
                  src="/images/about.png"
                  alt="Barista pouring latte art at the 7h3kn0w3r Coffee slow bar"
                  className="animate-blob-morph aspect-[4/5] w-full border-2 border-espresso/80 object-cover"
                  style={{ borderRadius: "var(--blob-alt)" }}
                />
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div>
                <h3 className="font-display text-3xl font-bold text-espresso sm:text-4xl">
                  A coffee house for the curious.
                </h3>
                <p className="mt-5 leading-relaxed text-coffee/85">
                  We started 7h3kn0w3r with a simple suspicion: most coffee shops keep
                  their best secrets behind the counter. So we built ours differently —
                  single-origin beans we can trace back to the farm, roasted in small
                  batches and brewed at an unhurried, slow-bar pace.
                </p>
                <p className="mt-4 leading-relaxed text-coffee/85">
                  Ask what&apos;s in your cup and we&apos;ll tell you everything — the
                  altitude the beans grew at, the roast they took, the hour your cold
                  brew began steeping. The only mystery left is which pour you&apos;ll
                  fall for first.
                </p>
                <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {PILLARS.map(({ icon: Icon, title, text }) => (
                    <div
                      key={title}
                      className="blob-hover border-2 border-espresso/80 bg-card p-4 text-center"
                      style={{ borderRadius: "var(--blob)" }}
                    >
                      <span className="mx-auto grid size-11 place-items-center rounded-full bg-espresso text-caramel">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <h4 className="mt-3 font-display text-sm font-bold text-espresso">
                        {title}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-coffee/75">{text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ================= REVIEWS ================= */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeading outline="REVIEWS" title="What people whisper" />
          </Reveal>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {REVIEWS.map((review, i) => (
              <Reveal key={review.name} delay={i * 90}>
                <figure
                  className="blob-hover flex h-full flex-col gap-4 border-2 border-espresso/80 bg-card p-6"
                  style={{ borderRadius: "var(--blob)" }}
                >
                  <div className="flex items-center gap-3">
                    { }
                    <img
                      src={review.avatar}
                      alt={`Portrait of ${review.name}`}
                      className="size-14 rounded-full border-2 border-caramel/60 object-cover"
                    />
                    <figcaption>
                      <p className="font-display text-sm font-bold text-espresso">
                        {review.name}
                      </p>
                      <p className="text-xs text-coffee/70">{review.since}</p>
                    </figcaption>
                  </div>
                  <div
                    className="flex gap-0.5 text-caramel"
                    role="img"
                    aria-label="Rated 5 out of 5 stars"
                  >
                    {Array.from({ length: 5 }).map((_, s) => (
                      <Star key={s} className="size-4 fill-current" aria-hidden />
                    ))}
                  </div>
                  <blockquote className="text-sm italic leading-relaxed text-coffee/85">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ================= CTA BAND ================= */}
      <section
        className="relative overflow-hidden bg-espresso py-20 sm:py-24"
        style={{
          backgroundImage: "url('/images/bg-dark.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="texture-dots absolute inset-0 bg-espresso/85" aria-hidden />
        <Reveal className="relative mx-auto w-full max-w-3xl px-4 text-center sm:px-6">
          <h2 className="font-display text-4xl font-bold text-cream sm:text-5xl">
            Craving your next cup?
          </h2>
          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-cream/80">
            Your next favourite pour is already on the menu — you just haven&apos;t met
            it yet. Order ahead and we&apos;ll have it waiting, hot or over ice.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              onClick={() => navigate("/menu")}
              className="min-h-11 bg-caramel px-6 text-espresso hover:bg-cream"
            >
              Order now
              <ArrowRight className="size-4" aria-hidden />
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate("/track")}
              className="min-h-11 border-cream/40 bg-transparent px-6 text-cream hover:bg-cream/10 hover:text-cream"
            >
              <PackageSearch className="size-4" aria-hidden />
              Track your order
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
