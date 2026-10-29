"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Coffee, Menu, ShoppingCart, User, LogOut, LayoutDashboard, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/components/session-provider";
import { useHashRoute, navigate } from "@/lib/router";
import { cartCount, useCartStore } from "@/store/cart";

const ROLE_LABELS: Record<string, string> = {
  customer: "Customer",
  barista: "Barista",
  admin: "Admin",
};

function Logo() {
  return (
    <Link
      href="#/"
      className="group flex items-baseline gap-2"
      aria-label="7h3kn0w3r Coffee — home"
    >
      <span className="flex items-center gap-1.5">
        <span className="grid size-8 place-items-center rounded-xl bg-espresso text-caramel transition-colors group-hover:bg-coffee">
          <Coffee className="size-4" aria-hidden />
        </span>
        <span className="font-display text-xl font-bold tracking-tight text-espresso">
          7h3kn0w3r
        </span>
      </span>
      <span className="hidden text-[10px] font-semibold uppercase tracking-[0.3em] text-caramel-dark sm:inline">
        Coffee
      </span>
    </Link>
  );
}

export function Navbar() {
  const route = useHashRoute();
  const { user, logout } = useSession();
  const items = useCartStore((s) => s.items);
  const count = cartCount(items);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Close the mobile menu whenever the route changes (render-time adjustment).
  const [prevRoute, setPrevRoute] = useState(route.full);
  if (prevRoute !== route.full) {
    setPrevRoute(route.full);
    setMobileOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Menu" },
    { href: "/track", label: "Track Order" },
  ];

  const dashboard =
    user?.role === "admin"
      ? { href: "/admin", label: "Admin Dashboard" }
      : user?.role === "barista"
        ? { href: "/barista", label: "Barista Dashboard" }
        : user
          ? { href: "/customer", label: "My Orders" }
          : null;

  const isActive = (href: string) =>
    href === "/" ? route.path === "/" : route.path.startsWith(href);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "border-b border-espresso/10 bg-cream/90 shadow-[0_8px_30px_-18px_rgb(43_27_22/0.5)] backdrop-blur-md"
          : "border-b border-transparent bg-cream/70 backdrop-blur-sm"
      }`}
    >
      <nav
        className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
        aria-label="Main navigation"
      >
        <Logo />

        {/* Desktop links */}
        <ul className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={`#${l.href}`}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  isActive(l.href)
                    ? "bg-espresso text-cream"
                    : "text-coffee hover:bg-espresso/10 hover:text-espresso"
                }`}
                aria-current={isActive(l.href) ? "page" : undefined}
              >
                {l.label}
              </Link>
            </li>
          ))}
          {dashboard ? (
            <li>
              <Link
                href={`#${dashboard.href}`}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  isActive(dashboard.href)
                    ? "bg-espresso text-cream"
                    : "text-coffee hover:bg-espresso/10 hover:text-espresso"
                }`}
                aria-current={isActive(dashboard.href) ? "page" : undefined}
              >
                {dashboard.label}
              </Link>
            </li>
          ) : null}
        </ul>

        {/* Right side */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate("/cart")}
            className="relative grid size-10 cursor-pointer place-items-center rounded-full text-espresso transition-colors hover:bg-espresso/10"
            aria-label={`Cart (${count} items)`}
          >
            <ShoppingCart className="size-5" aria-hidden />
            {count > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-caramel px-1 text-[11px] font-bold text-espresso">
                {count}
              </span>
            ) : null}
          </button>

          {user ? (
            <div className="hidden md:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="gap-2 border-espresso/30 bg-card hover:bg-espresso/5">
                    <User className="size-4" aria-hidden />
                    <span className="max-w-28 truncate">{user.fullName.split(" ")[0]}</span>
                    <Badge className="bg-caramel text-espresso hover:bg-caramel">
                      {ROLE_LABELS[user.role] ?? user.role}
                    </Badge>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel>
                    <p className="truncate text-sm font-semibold">{user.fullName}</p>
                    <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate(dashboard?.href ?? "/")}>
                    <LayoutDashboard className="size-4" aria-hidden />
                    {dashboard?.label ?? "Dashboard"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/customer")}>
                    <Package className="size-4" aria-hidden />
                    My Orders
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => void logout()}
                    className="text-destructive focus:text-destructive"
                  >
                    <LogOut className="size-4" aria-hidden />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Button
                variant="outline"
                className="border-espresso/30 bg-card hover:bg-espresso/5"
                onClick={() => navigate("/login")}
              >
                Sign in
              </Button>
              <Button
                className="bg-espresso text-cream hover:bg-caramel hover:text-espresso"
                onClick={() => navigate("/register")}
              >
                Join us
              </Button>
            </div>
          )}

          {/* Mobile hamburger */}
          <button
            className="grid size-10 cursor-pointer place-items-center rounded-full text-espresso hover:bg-espresso/10 md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? "✕" : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </nav>

      {/* Mobile panel */}
      {mobileOpen ? (
        <div className="border-t border-espresso/10 bg-cream px-4 pb-5 pt-3 shadow-lg md:hidden">
          <ul className="flex flex-col gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={`#${l.href}`}
                  className={`block rounded-xl px-4 py-3 text-sm font-medium ${
                    isActive(l.href) ? "bg-espresso text-cream" : "text-coffee hover:bg-espresso/10"
                  }`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
            {dashboard ? (
              <li>
                <Link
                  href={`#${dashboard.href}`}
                  className={`block rounded-xl px-4 py-3 text-sm font-medium ${
                    isActive(dashboard.href)
                      ? "bg-espresso text-cream"
                      : "text-coffee hover:bg-espresso/10"
                  }`}
                >
                  {dashboard.label}
                </Link>
              </li>
            ) : null}
          </ul>
          <div className="mt-4 flex gap-2 border-t border-espresso/10 pt-4">
            {user ? (
              <>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold text-espresso">
                    {user.fullName}
                  </span>
                  <span className="text-xs text-coffee/70">
                    {ROLE_LABELS[user.role] ?? user.role}
                  </span>
                </div>
                <Button
                  variant="outline"
                  className="border-espresso/30"
                  onClick={() => void logout()}
                >
                  <LogOut className="size-4" aria-hidden /> Sign out
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  className="flex-1 border-espresso/30"
                  onClick={() => navigate("/login")}
                >
                  Sign in
                </Button>
                <Button
                  className="flex-1 bg-espresso text-cream hover:bg-caramel hover:text-espresso"
                  onClick={() => navigate("/register")}
                >
                  Join us
                </Button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
