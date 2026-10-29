"use client";

import { useState, type FormEvent } from "react";
import { Coffee, Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/components/session-provider";
import { useToast } from "@/hooks/use-toast";
import { api, ApiClientError } from "@/lib/api-client";
import { navigate, useHashRoute } from "@/lib/router";
import type { SessionUser } from "@/lib/types";

const MIN_PASSWORD_LENGTH = 8;

export function RegisterView() {
  const route = useHashRoute();
  const { setUser } = useSession();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await api<{ user: SessionUser }>("/api/auth/register", {
        method: "POST",
        body: { fullName: fullName.trim(), email: email.trim(), password },
      });
      setUser(data.user);
      setFullName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      toast({
        title: `Welcome to 7h3kn0w3r Coffee, ${data.user.fullName.split(" ")[0]}!`,
        description: "Your first cup is waiting on the menu.",
      });
      const next = route.query.get("next");
      if (next && next.startsWith("/")) {
        navigate(next);
      } else {
        navigate("/menu");
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(
          err.status === 409
            ? "An account with this email already exists. Try signing in."
            : err.message
        );
      } else {
        setError("Something went wrong. Please try again.");
      }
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
        <h1 className="mt-4 font-display text-3xl font-bold text-espresso">Join the curious</h1>
        <p className="mt-2 text-sm text-coffee/80">
          Create an account to order ahead and track your cups.
        </p>
      </div>

      {/* Form card */}
      <div
        className="mt-8 border-2 border-espresso/80 bg-card p-6"
        style={{ borderRadius: "var(--blob)" }}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="register-name">Full name</Label>
            <Input
              id="register-name"
              type="text"
              required
              autoComplete="name"
              placeholder="Ada Lovelace"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="min-h-11 border-espresso/25 bg-cream/40"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="register-email">Email</Label>
            <Input
              id="register-email"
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
            <Label htmlFor="register-password">Password</Label>
            <div className="relative">
              <Input
                id="register-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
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
            <p className="text-xs text-coffee/60">At least {MIN_PASSWORD_LENGTH} characters.</p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="register-confirm">Confirm password</Label>
            <Input
              id="register-confirm"
              type="password"
              required
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="min-h-11 border-espresso/25 bg-cream/40"
            />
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
                Creating your account…
              </>
            ) : (
              <>
                <UserPlus className="size-4" aria-hidden />
                Create account
              </>
            )}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs leading-relaxed text-coffee/60">
          Accounts are created as customers — staff roles are granted by an administrator.
        </p>

        <p className="mt-5 border-t border-espresso/10 pt-5 text-center text-sm text-coffee/80">
          Already have an account?{" "}
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="cursor-pointer font-semibold text-espresso underline-offset-4 hover:underline"
          >
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
