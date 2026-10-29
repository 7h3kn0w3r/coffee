"use client";

import { useEffect, useMemo } from "react";
import { Coffee } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SessionProvider } from "@/components/session-provider";
import { Navbar } from "@/components/coffee/navbar";
import { Footer } from "@/components/coffee/footer";
import { useHashRoute, navigate } from "@/lib/router";

import { HomeView } from "@/components/coffee/views/home-view";
import { MenuView } from "@/components/coffee/views/menu-view";
import { ProductView } from "@/components/coffee/views/product-view";
import { CartView } from "@/components/coffee/views/cart-view";
import { CheckoutView } from "@/components/coffee/views/checkout-view";
import { LoginView } from "@/components/coffee/views/login-view";
import { RegisterView } from "@/components/coffee/views/register-view";
import { TrackOrderView } from "@/components/coffee/views/track-order-view";
import { CustomerDashboard } from "@/components/coffee/dashboards/customer-dashboard";
import { BaristaDashboard } from "@/components/coffee/dashboards/barista-dashboard";
import { AdminDashboard } from "@/components/coffee/dashboards/admin-dashboard";

function NotFoundView() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl flex-col items-center justify-center gap-4 px-4 pt-24 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-espresso text-caramel">
        <Coffee className="size-7" aria-hidden />
      </span>
      <h1 className="font-display text-4xl font-bold text-espresso">404 — Page not found</h1>
      <p className="max-w-sm text-sm text-coffee/80">
        This page seems to have vanished like steam from a fresh cup.
      </p>
      <Button className="mt-2 bg-espresso text-cream hover:bg-caramel hover:text-espresso" onClick={() => navigate("/")}>
        Back to home
      </Button>
    </div>
  );
}

export default function Page() {
  const route = useHashRoute();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route.path]);

  const view = useMemo(() => {
    const [root, param] = route.parts;
    switch (root) {
      case undefined:
        return <HomeView />;
      case "menu":
        return <MenuView />;
      case "product":
        return param ? <ProductView productId={param} /> : <MenuView />;
      case "cart":
        return <CartView />;
      case "checkout":
        return <CheckoutView />;
      case "login":
        return <LoginView />;
      case "register":
        return <RegisterView />;
      case "track":
        return <TrackOrderView />;
      case "customer":
        return <CustomerDashboard />;
      case "barista":
        return <BaristaDashboard />;
      case "admin":
        return <AdminDashboard />;
      default:
        return <NotFoundView />;
    }
  }, [route.full]);

  return (
    <SessionProvider>
      <div className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-espresso focus:px-4 focus:py-2 focus:text-cream"
        >
          Skip to content
        </a>
        <Navbar />
        <main id="main" className="flex-1">
          {view}
        </main>
        <Footer />
      </div>
    </SessionProvider>
  );
}
