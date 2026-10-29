# 7h3kn0w3r Coffee — Supabase Setup Guide

Complete setup instructions for the **7h3kn0w3r Coffee** management system
(customer ordering, barista board, admin analytics) on
[Supabase](https://supabase.com).

The migration kit consists of three SQL files — run them in this exact order:

| # | File             | Creates                                                |
|---|------------------|--------------------------------------------------------|
| 1 | `schema.sql`     | Tables, constraints, indexes                            |
| 2 | `functions.sql`  | Role helpers, triggers, RPC functions                   |
| 3 | `policies.sql`   | Row Level Security policies + column-level hardening    |

All three files are **idempotent** — running them again is safe.

---

## 1. Architecture Overview

The system is a standard Supabase stack; the frontend never talks to the
database directly — it talks to Supabase's API gateway, which enforces every
rule below:

```
Browser (Next.js, anon key only)
   │
   ▼
Supabase API gateway (PostgREST + GoTrue Auth)
   │  JWT identifies the caller as: anon | authenticated
   ▼
PostgreSQL (RLS policies + SECURITY DEFINER RPCs)
```

* **Supabase Auth** handles registration and login (email + password). Every
  new account triggers `handle_new_user()`, which creates a matching
  `public.profiles` row with `role = 'customer'`. Staff roles are **never**
  granted at registration.
* **PostgreSQL + RLS** is the single source of truth for authorization. Every
  table has Row Level Security enabled; guests (`anon`) and signed-in users
  (`authenticated`) can only reach rows the policies explicitly allow.
* **SECURITY DEFINER RPCs** (`create_order`, `track_order`, `get_analytics`,
  `advance_order_status`) are the guarded, transactional entry points for
  anything that must not trust the client: order placement (server-side price
  snapshots and totals), guest tracking, analytics, and the order state
  machine. Each RPC re-checks permissions internally because it runs with
  elevated rights.
* **The frontend uses ONLY the anon key.** The anon key is safe to ship to
  browsers precisely because RLS + RPC guards do the authorizing — the key
  itself grants nothing.

The three application roles map onto the same `authenticated` Postgres role;
the `profiles.role` column (`customer` / `barista` / `admin`) distinguishes
them, checked by the `is_staff()` / `is_admin()` helpers.

---

## 2. Step-by-Step Database Setup

### 2.1 Create the project

1. Go to [supabase.com](https://supabase.com) → **New project**.
2. Pick a name (e.g. `7h3kn0w3r-coffee`), a strong database password, and a
   region close to your users.
3. Wait for provisioning to finish.

### 2.2 Run the SQL files — order matters

Open **SQL Editor** (left sidebar) → **New query**, then run the three files
**in order**, one at a time:

1. Paste `supabase/schema.sql` → **Run**.
2. Paste `supabase/functions.sql` → **Run**.
3. Paste `supabase/policies.sql` → **Run**.

Why the order matters:

* `functions.sql` references tables from `schema.sql`
  (e.g. `create_order` inserts into `orders`), and creates triggers on
  `auth.users`.
* `policies.sql` references the helper functions from `functions.sql`
  (`is_admin()`, `is_staff()`, `is_barista()`), and `functions.sql` needs the
  tables to exist.
* Running them out of order fails with `relation "..." does not exist` or
  `function public.is_admin() does not exist` — just run the missing file and
  retry.

Each file may be re-run at any time (tables use `if not exists`, functions use
`create or replace`, policies are dropped before being recreated).

### 2.3 Verify

Run this in the SQL Editor — you should see 4 tables, 0 policies and 0
functions missing:

```sql
select table_name from information_schema.tables
 where table_schema = 'public'
 order by table_name;
-- Expected: order_items, orders, products, profiles
```

Optionally check the triggers exist:

```sql
select tgname from pg_trigger
 where not tgisinternal and tgrelid in (
   'public.profiles'::regclass, 'public.products'::regclass,
   'public.orders'::regclass, 'auth.users'::regclass
 );
-- Expected: on_auth_user_created, *_set_updated_at, *_guard_* triggers
```

---

## 3. Enable Email/Password Authentication

1. Dashboard → **Authentication** → **Providers** → **Email** → make sure it is
   **Enabled**.
2. For local testing: open **Authentication → Settings** (or *Sign In / Up*)
   and turn **"Confirm email" OFF**. Users are then signed up and logged in
   immediately, which makes iterating much faster.
   In production, leave confirmation ON: users receive a verification email
   and must click the link before their session works. Either way,
   `handle_new_user()` creates the `profiles` row the moment the
   `auth.users` row is inserted.
3. (Optional) Configure the sender under **Authentication → Emails** so
   confirmation/reset mails arrive reliably.

> Note: with confirmation ON, a row exists in `auth.users` (and therefore in
> `profiles`) before the email is confirmed. If you want unconfirmed users
> blocked from ordering, that is already covered for staff by
> `is_active`-aware helpers, and can be extended later if needed.

---

## 4. Creating the FIRST ADMIN Account (securely)

Registration always produces `role = 'customer'` — `handle_new_user()`
hard-codes it, and the `profiles_guard_self_update` trigger blocks any
non-admin from ever writing `role` or `is_active`. So the first admin must be
promoted with SQL, exactly once:

**Step 1 — Register normally through the app**
Sign up with email/password via the app's register form (or
`supabase.auth.signUp`). This creates the account and, via the trigger, a
profile row with `role = 'customer'`.

**Step 2 — Promote via the SQL Editor**
Dashboard → **SQL Editor** → paste and run (replace the email):

```sql
update public.profiles
   set role = 'admin'
 where email = 'you@example.com';
```

**Step 3 — Verify**

```sql
select id, email, role, is_active from public.profiles
 where email = 'you@example.com';
-- role must read: admin
```

Log out and back in (the role helpers re-read `profiles` on every request, so no
token refresh is strictly required — but a fresh session is the cleanest test)
and confirm the admin UI appears.

**Why registration can never grant admin:** the only code path that creates
profiles is the `handle_new_user()` trigger, which inserts `'customer'`
unconditionally. The only paths that can change `profiles.role` are (a) the
SQL Editor / dashboard, which runs as the table owner, and (b) the
`profiles_admin_update` RLS policy, which requires `is_admin()` — i.e. an
admin can promote staff **from the app**, but nobody can bootstrap themselves.

---

## 5. Creating BARISTA Accounts

Two supported flows:

**Flow A — promote after self-registration (same as admin):**

1. The barista registers through the app like any customer.
2. An admin runs:

```sql
update public.profiles
   set role = 'barista'
 where email = 'barista@example.com';
```

3. Verify with `select role from public.profiles where email = '...'`.

**Flow B — promote from the app (no SQL):**
Once you have at least one admin, use the app's **User Management** screen:
`profiles_admin_update` allows admins to update any profile through the API
(`supabase.from('profiles').update({ role: 'barista' }).eq('id', userId)`).

Either way the change takes effect on the barista's **next request** — the
helpers re-read `profiles` on every call. To temporarily suspend a staff
member, set `is_active = false` instead of deleting the account: all
`is_admin()/is_staff()` checks immediately return false for that user.

---

## 6. Configuring the Frontend

1. Copy the template:

```bash
cp .env.example .env.local
```

2. Fill in the two public values from
   **Dashboard → Project Settings → API**:

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_ANON_KEY
```

3. Leave `SUPABASE_SERVICE_ROLE_KEY` commented out unless you run server-side
   admin scripts (see §8). `DATABASE_URL` only matters for the local sandbox
   runtime and can stay as-is.
4. Restart the dev server so the new variables are picked up.

---

## 7. Supabase API Request Reference

Every app operation and the exact client call for it. `supabase` is the
browser client created with `createClient(url, anonKey)`.

| # | Operation (role) | Client call | REST equivalent |
|---|------------------|-------------|-----------------|
| 1 | Browse menu (guest) | `supabase.from('products').select('*').eq('is_active', true)` — RLS already hides soft-deleted rows; the `.eq` is belt & braces. Sold-out items (`is_available = false`) are returned but shown disabled. | `GET /rest/v1/products?select=*&is_active=eq.true` |
| 2 | Register (anyone) | `supabase.auth.signUp({ email, password, options: { data: { full_name } } })` — `full_name` flows into `profiles.full_name` via the trigger. | `POST /auth/v1/signup` |
| 3 | Login | `supabase.auth.signInWithPassword({ email, password })` | `POST /auth/v1/token?grant_type=password` |
| 4 | Logout | `supabase.auth.signOut()` | `POST /auth/v1/logout` |
| 5 | Current profile | `supabase.from('profiles').select('*').eq('id', user.id).single()` | `GET /rest/v1/profiles?id=eq.…` |
| 6 | Update my name (customer) | `supabase.from('profiles').update({ full_name: 'New Name' }).eq('id', user.id)` — the guard trigger rejects attempts to also change `role`/`is_active`/`email`. | `PATCH /rest/v1/profiles?id=eq.…` |
| 7 | Place order (customer) | `const { data, error } = await supabase.rpc('create_order', { p_items: [{ product_id, quantity }, …] })` → `data = { order_id, tracking_ref, total_amount }`. **Never** build orders/rows client-side. | `POST /rest/v1/rpc/create_order` |
| 8 | My orders (customer) | `supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false })` — RLS scopes rows to the caller; no `user_id` filter needed. | `GET /rest/v1/orders?select=*,order_items(*)&order=created_at.desc` |
| 9 | Guest tracking (no login) | `const { data } = await supabase.rpc('track_order', { p_ref: '7h3-AB12CD34' })` — `data === null` means "not found". Case-insensitive. | `POST /rest/v1/rpc/track_order` |
| 10 | Barista board (barista/admin) | `supabase.from('orders').select('*, order_items(*), profiles(full_name)').order('created_at')` + client-side polling (`setInterval` / refetch every 5–10 s or on window focus). | `GET /rest/v1/orders?select=*,order_items(*),profiles(full_name)&order=created_at` |
| 11 | Advance status (barista/admin) | `supabase.rpc('advance_order_status', { p_order_id, p_status })` with `p_status` ∈ `preparing` \| `ready` \| `completed` \| `cancelled`. The RPC enforces the state machine. | `POST /rest/v1/rpc/advance_order_status` |
| 12 | Toggle sold-out (barista) | `supabase.from('products').update({ is_available: false }).eq('id', productId)` — the guard trigger rejects any other column change. | `PATCH /rest/v1/products?id=eq.…` |
| 13 | Product CRUD (admin) | `supabase.from('products').insert({ name, price, category, image_url, description })` / `.update({ price })` / `.delete()` — RLS restricts all three to admins. | `POST/PATCH/DELETE /rest/v1/products` |
| 14 | Staff management (admin) | `supabase.from('profiles').select('id, full_name, email, role, is_active')` and `.update({ role: 'barista' })` / `.update({ is_active: false })` | `GET/PATCH /rest/v1/profiles` |
| 15 | Revenue analytics (admin) | `supabase.rpc('get_analytics')` → `{ today, daily[7], weekly[6], monthly[6] }` (revenue = completed orders only) | `POST /rest/v1/rpc/get_analytics` |

Frontend error handling: RPCs raise human-readable Postgres errors — surface
`error.message` from the `error` object (e.g. `"Product "Latte" is currently
sold out."`).

---

## 8. Security Notes

### 8.1 RLS summary — who can do what

| Table | Guest (`anon`) | Customer | Barista | Admin |
|---|---|---|---|---|
| `profiles` | — | SELECT own; UPDATE own (name only, trigger-enforced) | SELECT all (names for the board) | SELECT all; UPDATE all (promote, deactivate); DELETE |
| `products` | SELECT active only | SELECT active only | SELECT active only; **UPDATE `is_available` only** (trigger-enforced) | SELECT all (incl. soft-deleted); INSERT/UPDATE/DELETE all columns |
| `orders` | — | SELECT own; INSERT own-`pending` (prefer RPC) | SELECT all; UPDATE `status` column only (column grants) | SELECT all; UPDATE `status`; (CRUD via RPC/dashboard) |
| `order_items` | — | SELECT own (via parent order); INSERT into own pending order | SELECT all | SELECT all |
| RPCs | `track_order` | + `create_order` | + `advance_order_status` | + `get_analytics` |

Nobody — not even admins — can change a completed order's history: line items
are immutable snapshots and `advance_order_status` only writes
`status`/`updated_at`.

### 8.2 Price integrity

* `create_order()` reads `product_name` and `price` **from the database** while
  holding a `FOR UPDATE` row lock, so a menu edit mid-checkout cannot skew an
  order, and two concurrent orders can't both pass validation on a row about
  to change.
* `subtotal` and `total_amount` are computed server-side; any
  price/quantity/name fields in the client payload are ignored.
* Later menu edits never rewrite history: `order_items` stores the snapshot,
  and `product_id` becomes `NULL` if the product is ever deleted
  (`on delete set null`), keeping the historical record intact.

### 8.3 Keys — which one, where

* **Anon key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)** — the only key the frontend
  ever needs. It is safe to expose because every request passes through RLS
  and the RPC guards; possession of the key grants nothing beyond
  "browse the menu + track an order”.
* **Service role key** — bypasses RLS entirely. If you must use it (bulk
  imports, cron jobs), keep it server-side only, never prefix it with
  `NEXT_PUBLIC_`, and never commit it. It stays commented out in
  `.env.example` on purpose.
* **Database password / SQL Editor** — owner-level access used for the one-time
  bootstrap in §4–5. The SQL Editor is not subject to RLS (table owner), which
  is exactly what the promotion statements rely on.

### 8.4 Design decisions worth knowing

* `is_admin()` is executable by `anon` — required because the
  `products_public_select` policy evaluates under the guest role. It only
  returns a boolean; it discloses nothing.
* `is_admin()/is_staff()/is_barista()` also require `is_active = true`, so
  deactivating a staff account instantly strips its privileges.
* Role/status transitions are enforced **twice**: RLS decides *who*, guard
  triggers and column grants decide *what* (`WITH CHECK` cannot see the OLD
  row, so "unchanged columns" rules must live in triggers).
* `FORCE ROW LEVEL SECURITY` is intentionally not enabled — see the comment at
  the bottom of `policies.sql`.
* `track_order()` returns `NULL` for unknown references (no exception, no data
  leak); analytics buckets use the database timezone (UTC by default).
* Tracking references look like `7H3-4F9A2C7B` and are matched
  case-insensitively.

---

## 9. Testing Checklist

Run through these after setup; each should behave exactly as described.

### Guests (not signed in)
- [ ] Menu loads and shows all active products (sold-out items visible but disabled).
- [ ] `track_order` with a valid reference returns status, items, totals and a
      first name — but no email, no user id, no order id.
- [ ] `track_order` with a lowercase reference matches (case-insensitive).
- [ ] `track_order` with a wrong reference returns `data: null` (shown as
      "order not found").
- [ ] `select * from orders` via the REST endpoint returns an empty array /
      RLS error — no rows leak.
- [ ] `create_order` and `get_analytics` fail with *"Not authenticated"* /
      *"Admin access required"*.

### Customers
- [ ] Registering creates a profile automatically with `role = 'customer'` and
      `full_name` from the signup form (or email local-part).
- [ ] `create_order` with 2 different products returns a correct
      `total_amount`; `order_items` rows show the snapshot `unit_price`.
- [ ] Ordering a sold-out (`is_available = false`) or soft-deleted
      (`is_active = false`) product is rejected with a clear message.
- [ ] Payload abuse is rejected: `quantity: 0`, `quantity: 51`, missing
      `product_id`, non-array `p_items`, injected `price` fields (ignored).
- [ ] "My orders" shows only the customer's own orders (create a second
      account to confirm isolation).
- [ ] Direct `update profiles set role = 'admin'` (id = self) is rejected:
      *"Role changes require an administrator."*
- [ ] `advance_order_status` and `get_analytics` are rejected
      (*"Staff access required"* / *"Admin access required"*).

### Baristas
- [ ] Barista board lists **all** orders with items and customer names.
- [ ] `pending → preparing → ready → completed` works; each step bumps
      `updated_at`.
- [ ] Illegal jumps fail: `pending → completed`, `completed → anything`,
      `cancelled → anything`.
- [ ] Cancellation works from any live state.
- [ ] Toggling `is_available` on a product succeeds.
- [ ] Attempting to change `price`/`name`/`is_active` as a barista is rejected:
      *"Baristas may only toggle 'is_available'…"*.
- [ ] Product insert/delete as a barista is denied by RLS.
- [ ] `get_analytics` is rejected (*"Admin access required"*).

### Admins
- [ ] Sees soft-deleted products in the product manager and can restore them.
- [ ] Full product CRUD works; soft-deleting (`is_active = false`) hides an
      item from guests instantly.
- [ ] Promotes a user to barista via SQL **and** via the app's user management.
- [ ] `get_analytics` returns `today/daily/weekly/monthly`; revenue includes
      **completed orders only** (compare with a cancelled order of equal
      amount).
- [ ] Direct `PATCH /rest/v1/orders` with `{"total_amount": 0}` as admin/staff
      is blocked by the column grants (permission denied for table orders).

---

## 10. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `function public.is_admin() does not exist` while running `policies.sql` | `functions.sql` was not run, or was run after `policies.sql`. Run files in order 1 → 2 → 3. |
| `permission denied for function is_admin` as a guest | The `grant execute … to anon` statement in `functions.sql` was skipped — re-run `functions.sql`. |
| Signup succeeds but no `profiles` row appears | The `on_auth_user_created` trigger is missing — re-run `functions.sql` (Section 2). |
| Promotion SQL reports `UPDATE 0` | Wrong email, or someone enabled `FORCE ROW LEVEL SECURITY` (see §8.4 / the note in `policies.sql`). |
| `permission denied for table orders` when PATCHing as staff | Expected for any column other than `status` — that is the column-level hardening working. Use `advance_order_status`. |
| Emails never arrive | Authentication → Emails: configure a real sender; or disable "Confirm email" for local testing. |
| Stale role after promoting a user | Helpers re-read `profiles` per request; if the UI still shows the old role, hard-refresh so the client re-fetches the profile. |

---

*Kit contents: `schema.sql` · `functions.sql` · `policies.sql` ·
`SETUP.md` (this file) · `../.env.example`.*
