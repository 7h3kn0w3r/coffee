"use client";

import Link from "next/link";
import { Coffee, Clock, Mail, MapPin, Phone } from "lucide-react";
import { useSession } from "@/components/session-provider";

export function Footer() {
  const { user } = useSession();

  const quickLinks = [
    { href: "#/", label: "Home" },
    { href: "#/menu", label: "Menu" },
    { href: "#/track", label: "Track Order" },
    { href: "#/cart", label: "Cart" },
  ];

  const accountLinks = user
    ? [
        user.role === "admin"
          ? { href: "#/admin", label: "Admin Dashboard" }
          : user.role === "barista"
            ? { href: "#/barista", label: "Barista Dashboard" }
            : { href: "#/customer", label: "My Orders" },
        { href: "#/cart", label: "Cart" },
      ]
    : [
        { href: "#/login", label: "Sign In" },
        { href: "#/register", label: "Create Account" },
      ];

  return (
    <footer className="mt-auto bg-espresso text-cream">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {/* Brand */}
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-caramel/15 text-caramel">
              <Coffee className="size-4" aria-hidden />
            </span>
            <span className="font-display text-xl font-bold">7h3kn0w3r</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-caramel">
              Coffee
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/70">
            Your daily dose of discovery. Small-batch roasts, quiet corners and cups worth
            decoding — brewed for the curious.
          </p>
        </div>

        {/* Quick links */}
        <nav aria-label="Quick links">
          <h3 className="font-display text-base font-semibold text-caramel">Explore</h3>
          <ul className="mt-4 space-y-2.5">
            {quickLinks.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="text-sm text-cream/75 transition-all hover:pl-1.5 hover:text-caramel"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Account */}
        <nav aria-label="Account links">
          <h3 className="font-display text-base font-semibold text-caramel">Account</h3>
          <ul className="mt-4 space-y-2.5">
            {accountLinks.map((l) => (
              <li key={l.href + l.label}>
                <Link
                  href={l.href}
                  className="text-sm text-cream/75 transition-all hover:pl-1.5 hover:text-caramel"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Contact */}
        <div>
          <h3 className="font-display text-base font-semibold text-caramel">Visit Us</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-cream/75">
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-caramel/80" aria-hidden />
              7 Cipher Lane, Knowledge Quarter
            </li>
            <li className="flex items-start gap-2.5">
              <Phone className="mt-0.5 size-4 shrink-0 text-caramel/80" aria-hidden />
              +20 100 733 9663
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="mt-0.5 size-4 shrink-0 text-caramel/80" aria-hidden />
              hello@7h3kn0w3r.coffee
            </li>
            <li className="flex items-start gap-2.5">
              <Clock className="mt-0.5 size-4 shrink-0 text-caramel/80" aria-hidden />
              Daily · 7:00 — 23:00
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-cream/10">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-cream/60 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} 7h3kn0w3r Coffee — brewed with curiosity.</p>
          <p className="font-display italic text-caramel/80">Your Daily Dose of Discovery.</p>
        </div>
      </div>
    </footer>
  );
}
