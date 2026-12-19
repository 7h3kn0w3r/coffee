# ☕ 7h3kn0w3r Coffee — Management System

**Your Daily Dose of Discovery.**

A complete, working coffee shop management system built on the design DNA of the original
[coffee-shop-website-design](https://github.com/erickdc7/coffee-shop-website-design) frontend —
rebranded for **7h3kn0w3r Coffee** and upgraded from a static site into a full three-role
application with authentication, a live database, ordering, order tracking and analytics.

The original site's signature design language is preserved: the organic **blob border-radius**
shapes, **solid → dashed** border hovers, giant **outlined section headings**, the floating
hero cup, and the warm artisan layout — now dressed in the 7h3kn0w3r palette
(Espresso `#2B1B16` · Coffee `#5C3A2E` · Cream `#F5EFE6` · Caramel `#C69C6D` · Charcoal `#211A17`).

---

## 1. What's inside

| Area | Details |
|---|---|
| **Public storefront** | Home, Menu (category filters + search), Product details, Cart, Guest order tracking |
| **Customer** | Register/Login, checkout, My Orders dashboard, live order tracking, receipt + tracking reference |
| **Barista** | Dark live order board — auto-refreshing columns for Pending / Preparing / Ready, status workflow, cancellations with confirm dialogs |
| **Admin** | Dashboard (today's orders & revenue, pending/completed/cancelled), daily/weekly/monthly sales charts, order filters, full product CRUD, staff account & role management |
| **Database** | Profiles, Products, Orders, Order Items (price snapshots, server-computed totals) |
| **Supabase kit** | `supabase/schema.sql`, `supabase/functions.sql`, `supabase/policies.sql`, `supabase/SETUP.md` + `.env.example` for deploying against a real Supabase project |

### Demo accounts (seeded)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@7h3kn0w3r.coffee` | `Admin#12345` |
| Barista | `barista@7h3kn0w3r.coffee` | `Barista#12345` |
| Customer | `customer@7h3kn0w3r.coffee` | `Customer#12345` |

The login screen includes one-click **“Use”** buttons for all three demo accounts.
The database is also seeded with 12 branded products (one intentionally **sold out** to
demonstrate availability handling) and sample orders across the past 7 days.

---

## 2. Run it locally

```bash
bun install          # dependencies
bun run db:push      # create the SQLite schema
bun prisma/seed.ts   # products + demo users + sample orders
bun run dev          # http://localhost:3000
```

> The sandbox/development runtime uses **Prisma + SQLite** through Next.js API routes
> (`/api/...`). This is the mode that ships ready-to-run in this repository.
> For the **Supabase (PostgreSQL + RLS)** deployment path, see §5 — the complete SQL
> kit is included.

---

## 3. Roles & permissions

| Capability | Guest | Customer | Barista | Admin |
|---|:-:|:-:|:-:|:-:|
| Browse menu & product details | ✅ | ✅ | ✅ | ✅ |
| Add to cart | ✅ | ✅ | ✅ | ✅ |
| Place orders | ❌ (redirected to login) | ✅ | ✅ | ✅ |
| Track order by reference | ✅ | ✅ | ✅ | ✅ |
| View own orders | — | ✅ | ✅ | ✅ |
| View **all** orders | ❌ | ❌ | ✅ | ✅ |
| Change order status | ❌ | ❌ | ✅ | ✅ |
| Cancel orders | ❌ | ❌ | ✅ | ✅ |
| Financial analytics | ❌ | ❌ | ❌ | ✅ |
| Product CRUD & pricing | ❌ | ❌ | ❌ | ✅ |
| Manage staff accounts/roles | ❌ | ❌ | ❌ | ✅ |

**Enforcement is server-side** (API route guards + database checks), never just hidden buttons.

### Order lifecycle

```
pending → preparing → ready → completed
   ↘         ↘          ↘
  cancelled (any non-terminal state)
```

Transitions are validated server-side; `completed`/`cancelled` are terminal.
Baristas cannot skip states (e.g. `completed → preparing` returns **400**).

---

## 4. Security model (verified by automated tests)

- **Registration always creates a `customer`** — a `role` field in the request body is ignored.
- Passwords hashed with **scrypt** + per-user salt; sessions are httpOnly cookies with
  server-side revocation (deactivating a user kills their sessions instantly).
- **Prices are never trusted from the client.** Orders carry only `productId` + `quantity`;
  the server re-reads prices from the database, snapshots them into `order_items`, and
  computes totals in a transaction. (Verified: a tampered `price: 0.01` still charged $11.00.)
- **Duplicate order prevention**: identical item composition within 20 s returns
  `409 DUPLICATE_ORDER` (plus a single-flight submit button on the client).
- **RLS-equivalent row scoping**: customers can only read their own orders
  (`403` on other customers' orders); baristas can read/update orders but get
  `403` on analytics, product writes and user management.
- **Admin guards**: you cannot change your own role, deactivate yourself, or
  demote/deactivate the last active admin.
- **Guest tracking** returns only: reference, status, items, total, timestamps and the
  customer's **first name** — no emails, ids or other orders.
- Same-origin (CSRF) checks on all mutating requests.

---

## 5. Deploying against Supabase

The application ships with a complete, production-grade Supabase migration kit:

```
supabase/
├── schema.sql     # tables, constraints, indexes (idempotent DDL)
├── functions.sql  # triggers + SECURITY DEFINER RPCs
├── policies.sql   # Row Level Security for every table
└── SETUP.md       # step-by-step guide
```

**Quick summary** (full details in [`supabase/SETUP.md`](supabase/SETUP.md)):

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL Editor run, in order: `schema.sql` → `functions.sql` → `policies.sql`.
3. Enable **Email/Password** auth (Authentication → Providers).
4. Copy `.env.example` → `.env.local` and fill in
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (the **anon/publishable key only** — the service-role key must never reach the browser).
5. Register your first account through the app, then promote it:

   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

6. Create baristas the same way:

   ```sql
   update public.profiles set role = 'barista' where email = 'barista@example.com';
   ```

   …or promote them from **Admin → Users** in the app.

The SQL kit mirrors the local schema 1:1: `handle_new_user` auto-creates customer profiles
on signup, `create_order(p_items)` performs atomic, price-verified order creation,
`advance_order_status` enforces the lifecycle, `track_order` is guest-safe, and
`get_analytics` is admin-gated. RLS policies enforce exactly the permission matrix above.

### Supabase API operations used

| App operation | Supabase client call | REST equivalent |
|---|---|---|
| Browse menu | `supabase.from('products').select('*').eq('is_active', true)` | `GET /rest/v1/products?select=*&is_active=eq.true` |
| Product details | `supabase.from('products').select().eq('id', id).single()` | `GET /rest/v1/products?id=eq.{id}` |
| Register | `supabase.auth.signUp({ email, password, options: { data: { full_name } } })` | `POST /auth/v1/signup` |
| Login | `supabase.auth.signInWithPassword({ email, password })` | `POST /auth/v1/token?grant_type=password` |
| Logout | `supabase.auth.signOut()` | `POST /auth/v1/logout` |
| Session | `supabase.auth.getUser()` | `GET /auth/v1/user` |
| Place order | `supabase.rpc('create_order', { p_items: [{ product_id, quantity }, …] })` | `POST /rest/v1/rpc/create_order` |
| My orders | `supabase.from('orders').select('*, order_items(*)').eq('user_id', uid)` | `GET /rest/v1/orders?user_id=eq.{uid}` |
| All orders (staff) | `supabase.from('orders').select('*, order_items(*), profiles(full_name)')` | `GET /rest/v1/orders?select=*,order_items(*),profiles(full_name)` |
| Update status | `supabase.rpc('advance_order_status', { p_order_id, p_status })` | `POST /rest/v1/rpc/advance_order_status` |
| Guest tracking | `supabase.rpc('track_order', { p_ref })` | `POST /rest/v1/rpc/track_order` |
| Analytics | `supabase.rpc('get_analytics')` | `POST /rest/v1/rpc/get_analytics` |
| Add product | `supabase.from('products').insert({ … })` | `POST /rest/v1/products` |
| Edit product/price | `supabase.from('products').update({ … }).eq('id', id)` | `PATCH /rest/v1/products?id=eq.{id}` |
| Deactivate product | `supabase.from('products').update({ is_active: false }).eq('id', id)` | `PATCH /rest/v1/products?id=eq.{id}` |
| Staff management | `supabase.from('profiles').update({ role }).eq('id', id)` | `PATCH /rest/v1/profiles?id=eq.{id}` |

All of these run with the **anon key**; RLS policies decide what each caller may read or write.

---

## 6. Testing checklist (all verified end-to-end)

**Guest**
- [x] Browse the full menu, filter categories, search products
- [x] View product details
- [x] Add products to cart (persists across pages)
- [x] Checkout attempt redirects to `#/login?next=/checkout`
- [x] Track an order with a reference — no personal data leaked

**Customer**
- [x] Register (auto sign-in, role forced to `customer`) and log in/out
- [x] Returned to checkout after login, cart intact
- [x] Place an order → receives tracking reference (`7H3-XXXXXXXX`)
- [x] Duplicate submission blocked (`409`) with clear message
- [x] My Orders shows only their own orders (other customers' orders → `403`)
- [x] Cannot change order status (`403`)
- [x] Live status updates while barista works the order

**Barista**
- [x] Live board auto-refreshes (no manual page reload) with Live indicator
- [x] Sees all incoming orders grouped by status with items, quantities, totals
- [x] Accepts and advances: pending → preparing → ready → completed
- [x] Invalid transitions rejected (`400`)
- [x] Cancel with confirmation dialog
- [x] Cannot access admin analytics / product pricing / user management (`403`)

**Admin**
- [x] Dashboard: orders today, revenue today (completed orders only — cancelled excluded), pending/completed/cancelled counts
- [x] Daily (7-day), weekly (6-week) and monthly (6-month) sales summaries with charts
- [x] Filter orders by status and date range
- [x] Add / edit / deactivate products; toggle availability (sold-out items can't be ordered)
- [x] Promote users to barista/admin (admin promotion requires confirmation)
- [x] Deactivate accounts (sessions revoked; last-admin and self-guards enforced)
- [x] Deactivated users cannot log in (`403`)

**Cross-cutting**
- [x] All data persists in the database and reflects immediately in the UI
- [x] Loading skeletons, toasts, empty states and confirm dialogs everywhere
- [x] Responsive on mobile (390 px), tablet and desktop
- [x] Sticky footer on short pages, pushed down on long pages
- [x] No console/page errors

---

## 7. Project structure

```
prisma/schema.prisma        # local database schema (SQLite)
prisma/seed.ts              # products, demo users, sample orders
src/app/page.tsx            # SPA shell (hash router → views)
src/app/layout.tsx          # fonts (Poppins + Playfair), metadata, favicon
src/app/api/…               # auth, products, orders, tracking, analytics, users
src/components/coffee/      # navbar, footer, shared brand components
src/components/coffee/views/       # home, menu, product, cart, checkout, auth, tracking
src/components/coffee/dashboards/  # customer, barista, admin
src/lib/                    # auth/session, api client, router, validators, types
src/store/cart.ts           # persisted cart (zustand)
public/images/              # AI-generated brand imagery + original review avatars
supabase/                   # schema.sql, functions.sql, policies.sql, SETUP.md
.env.example                # Supabase public config template
```

---

## 8. Brand notes

- **Logo**: text-based `7h3kn0w3r` in Playfair Display with a coffee-mark badge; readable at small sizes (`public/favicon.svg`).
- **Tagline**: *“Your Daily Dose of Discovery.”*
- **Product line**: 7h3kn0w3r Signature Latte, Midnight Espresso, Caramel Mystery, Dark Roast Americano, Hidden Mocha, Velvet Flat White, Golden Cortado, Whisper Cappuccino, Enigma Cold Brew, Mystic Matcha Latte, Butter Croissant, Dark Secret Cookie.
- Product photography and section imagery were AI-generated in a consistent premium/artisan style.

© 7h3kn0w3r Coffee — brewed with curiosity.

---

## API documentation (Swagger / OpenAPI 3.0)

The full API is described in `docs/openapi.yaml` — 14 paths, 20 operations, 18 schemas,
written against the actual route handlers.

To browse it:

1. **Swagger UI in the browser** — open `docs/swagger.html`. It renders the same spec with
   no build step.
2. **Swagger Editor** — paste `docs/openapi.yaml` into <https://editor.swagger.io>.

Authentication is a session cookie (`know3r_session`, httpOnly, SameSite=Lax). Call
`POST /api/auth/login` first; a client with a cookie jar (or the browser) carries it
automatically. There is no bearer token.

## What changed in this revision

| Area | Change |
|---|---|
| `GET /api` | Was a leftover `{"message":"Hello, world!"}` placeholder. Now a real health check returning `status`, `service`, `version` and the server time. |
| `POST /api/auth/login` | Added rate limiting: 10 attempts per IP and 5 per account per 5 minutes, returning `429 RATE_LIMITED`. A successful sign-in clears the account's failure budget. |
| `POST /api/auth/password` | **New.** Change your own password; verifies the current one and destroys every other session for the account. |
| `DELETE /api/orders/{id}` | **New.** Customers can cancel their own order while it is `pending` or `preparing`; staff can cancel any order that is not finished. Cancelling is a status change, so history is kept. |
| `src/lib/rate-limit.ts` | **New.** Dependency-free fixed-window limiter (process-local Map). |
| `tsconfig.json` | Excludes `examples/` so `tsc --noEmit` is clean — those sample files import `socket.io`, which is not a project dependency. |
| `docs/` | **New.** OpenAPI 3.0 spec plus a self-contained Swagger UI page. |
| `.env` | Was pointing at a machine-specific absolute path (`file:/home/z/my-project/db/custom.db`). Now a relative path, so the project runs from any folder. Added `.env.example`. |

`npx tsc --noEmit` passes with no errors.
