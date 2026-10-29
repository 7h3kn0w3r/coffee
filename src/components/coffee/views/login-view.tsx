"use client";

import { useState, type FormEvent } from "react";
import { Coffee, Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/components/session-provider";
import { useToast } from "@/hooks/use-toast";
import { api, ApiClientError } from "@/lib/api-client";
import { navigate, useHashRoute } from "@/lib/router";
import type { SessionUser } from "@/lib/types";

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@7h3kn0w3r.coffee", password: "Admin#12345" },
  { role: "Barista", email: "barista@7h3kn0w3r.coffee", password: "Barista#12345" },
  { role: "Customer", email: "customer@7h3kn0w3r.coffee", password: "Customer#12345" },
];

export function LoginView() {
  const route = useHashRoute();
  const { setUser } = useSession();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const data = await api<{ user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
      });
      setUser(data.user);
      toast({
        title: `Welcome back, ${data.user.fullName.split(" ")[0]}`,
        description: "Your usual table is waiting.",
      });
      const next = route.query.get("next");
      if (next && next.startsWith("/")) {
        navigate(next);
      } else if (data.user.role === "admin") {
        navigate("/admin");
      } else if (data.user.role === "barista") {
        navigate("/barista");
      } else {
        navigate("/");
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-16 pt-28 sm:px-6">
      {/* Brand mark */}
      <div className="text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-espresso text-caramel">
          <Coffee className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold text-espresso">Welcome back</h1>
        <p className="mt-2 text-sm text-coffee/80">Sign in to order and track your cups.</p>
      </div>

      {/* Form card */}
      <div
        className="mt-8 border-2 border-espresso/80 bg-card p-6"
        style={{ borderRadius: "var(--blob)" }}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-11 border-espresso/25 bg-cream/40"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="login-password">Password</Label>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-11 border-espresso/25 bg-cream/40 pr-14"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-coffee/70 transition-colors hover:bg-espresso/10 hover:text-espresso"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </button>
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full bg-espresso text-cream hover:bg-caramel hover:text-espresso"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Signing in…
              </>
            ) : (
              <>
                <LogIn className="size-4" aria-hidden />
                Sign in
              </>
            )}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-coffee/80">
          New here?{" "}
          <button
            type="button"
            onClick={() => navigate("/register")}
            className="cursor-pointer font-semibold text-espresso underline-offset-4 hover:underline"
          >
            Create an account
          </button>
        </p>
      </div>

      {/* Demo accounts */}
      <div className="mt-6 rounded-xl border border-espresso/15 bg-cream-dark/60 p-4 text-xs">
        <p className="font-semibold uppercase tracking-[0.18em] text-caramel-dark">
          Demo accounts — for testing the three roles
        </p>
        <div className="mt-3 flex flex-col gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <div
              key={account.email}
              className="flex items-center justify-between gap-3 rounded-lg bg-card/80 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-espresso">
                  {account.role}
                </p>
                <p className="truncate font-mono text-[11px] text-coffee/80">
                  {account.email}
                </p>
                <p className="truncate font-mono text-[11px] text-coffee/60">
                  {account.password}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-11 shrink-0 border-espresso/30 bg-card px-4 hover:bg-espresso/5"
                onClick={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                  setError(null);
                }}
              >
                Use
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
