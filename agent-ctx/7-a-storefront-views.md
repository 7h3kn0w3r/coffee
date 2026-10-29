# Task 7-a — Public & Storefront Views (7h3kn0w3r Coffee)

**Agent:** storefront-views agent
**Scope:** 8 client view components under `src/components/coffee/views/`
**Status:** ✅ Complete — all 8 files created, type-checked, linted clean, verified end-to-end in a headless browser.

## Files created (all start with `"use client";`)

| File | Export | Notes |
|---|---|---|
| `views/home-view.tsx` | `HomeView()` | Hero (bg-cream.jpg + overlay, steam wisps, floating mini-cards, blob-framed animate-float hero cup), espresso strip band with caramel dots, featured 4 products (`GET /api/products`), about section (animate-blob-morph image + 3 pillar boxes), 4 review cards, dark CTA band (bg-dark.jpg + bg-espresso/85 + texture-dots). |
| `views/menu-view.tsx` | `MenuView()` | PageShell; category pills derived from `PRODUCT_CATEGORIES` ∪ data (All first), 300 ms-debounced search, reads `?category=` via **render-time state adjustment** (no effect), client-side filtering, `CardSkeletonGrid` while loading, EmptyState + "Clear filters", "Showing X of Y pours" caption, retry on fetch error. |
| `views/product-view.tsx` | `ProductView({ productId })` | Back link, blob-framed image, category eyebrow, price, description, quantity stepper (min 1 / max 20, size-11 buttons), add-to-cart with toast, sold-out badge + disabled state, "You might also like" (same category, excludes self, slice 3), 404 → EmptyState. Reset-on-productId-change via render-time adjustment pattern. |
| `views/cart-view.tsx` | `CartView()` | Empty → EmptyState + browse action. Lines with blob thumbs, steppers (min 0 → remove), remove buttons; sticky (`lg:sticky lg:top-24`) summary card with per-line subtotals, total, "Prices are confirmed at checkout" note. Checkout button: session-loading-aware; guests get toast + `navigate("/login?next=/checkout")`. |
| `views/checkout-view.tsx` | `CheckoutView()` | Session guard (LoadingBlock → redirect-to-login effect → null). Empty-cart EmptyState. Two columns: review + totals / "Almost there" card ("Brewing for {first name}", email, total, single-flight "Place order" with spinner). Success state: caramel-bordered blob card, CheckCircle2, dashed mono reference box + clipboard copy + toast, "Track this order" → `/track?ref=REF`, "Back to menu". 409 DUPLICATE_ORDER → info toast + `/customer`; 422 → destructive toast + `/cart`. |
| `views/login-view.tsx` | `LoginView()` | Centered max-w-md, brand mark, blob-bordered card. Email + password (Eye/EyeOff toggle, size-11), rose error alert, single-flight submit. Demo accounts box (admin/barista/customer @7h3kn0w3r.coffee) with "Use" fill buttons. Post-login: toast "Welcome back, {first name}"; `next` param (validated to start with "/") or role default (admin→/admin, barista→/barista, customer→/). |
| `views/register-view.tsx` | `RegisterView()` | Same layout. Full name / email / password (min-8 hint) / confirm. Client checks: min length + mismatch (inline errors). 409 → "An account with this email already exists. Try signing in." Success: form cleared, `setUser`, toast "Welcome to 7h3kn0w3r Coffee, {first name}!", → `next` or `/menu`. Note: "Accounts are created as customers…". |
| `views/track-order-view.tsx` | `TrackOrderView()` | Guest-friendly. Mono/uppercase input + single-flight Track button. `?ref=` prefill + auto-submit. Result card: ref + copy, StatusBadge, "For {name}", placed/updated times. Horizontal timeline Pending→Preparing→Ready→Completed (check-filled past steps, `animate-live` pulsing current step, muted upcoming) on a 7-column grid; cancelled → rose banner instead. Items + dashed total row. Polls `POST /api/orders/track` every 10 s while pending/preparing/ready (skips when `document.hidden`, cleans up interval). 404 → EmptyState. |

## Deviation notes (important for other agents)

1. **`src/components/coffee/shared.tsx` line 210 had a pre-existing syntax error** (`style={{ borderRadius: "calc(var(--blob) * 0.9)"}` — missing closing brace) that made **every page 500** (`tsc` error TS1005 + Turbopack parse failure). I applied the minimal one-character fix `…}" }}` — no API/behavior change. This was required for anything to render.
2. `bg-dark.jpg` and `bg-cream.jpg` do **not** exist in `public/images/` yet (referenced per spec; hero/CTA have solid `bg-cream` / `bg-espresso` fallbacks + heavy overlays so they look correct without them). Requests currently return 404 — harmless. Anyone generating brand images should add `/images/bg-dark.jpg` + `/images/bg-cream.jpg`.
3. The repo-root `/agent-ctx` directory is not writable in this sandbox (root-owned); this record lives at **`/home/z/my-project/agent-ctx/7-a-storefront-views.md`** instead.
4. Lint rule `react-hooks/set-state-in-effect` (from eslint-config-next 16) forbids synchronous `setState` inside effects — I used promise-callback updates and the official "adjust state during render" pattern (menu category sync, product-view reset). Files that still violate this rule (not mine): `navbar.tsx:64`, `dashboards/admin-dashboard.tsx:482`, `dashboards/customer-dashboard.tsx:244` — plus pre-existing type errors in `dashboards/*` and `api/orders/route.ts` (serializeOrder `id` missing on the POST path's `lines` argument).

## Verification performed

- `bunx tsc --noEmit`: **0 errors** in all 8 view files (pre-existing errors elsewhere remain).
- `bunx eslint src/components/coffee/views/`: **0 errors, 0 warnings**.
- Headless browser (agent-browser) end-to-end: home renders all sections; menu pills/search; product page + stepper + add to cart; cart summary ($11.00 for 2× latte); guest checkout → `/login?next=/checkout` redirect; demo customer login → back to `/checkout`; order placed → success card with ref `7H3-F0783289`; "Track this order" → timeline "Pending (current)" + live-poll indicator. No console or page errors.

## Contracts relied on (verified against live routes)

- `GET /api/products` → `{ products: Product[] }` (active only, includes sold-out)
- `GET /api/products/{id}` → `{ product }` / 404 `{ error }`
- `POST /api/auth/login|register` → `{ user }` (register sets cookie, always creates customers)
- `POST /api/orders` → `{ order }` with `trackingRef`; 409 `DUPLICATE_ORDER`; 422 sold-out/invalid
- `POST /api/orders/track` → `{ order: TrackedOrder }` / 404 — **public, works for guests**
