-- ============================================================================
-- 7h3kn0w3r Coffee — Database Schema
-- ----------------------------------------------------------------------------
-- File    : supabase/schema.sql   (FILE 1 of 3)
-- Purpose : Idempotent DDL for the coffee shop management system.
-- Run in  : Supabase SQL Editor (or `supabase db push` / psql)
-- Run order:
--     1) schema.sql      (this file — tables, constraints, indexes)
--     2) functions.sql   (RPC functions, triggers, role helpers)
--     3) policies.sql    (row level security policies + hardening)
--   The order matters: functions reference tables, policies reference
--   functions. Re-running any file is safe (idempotent).
-- Notes  :
--   * All objects live in schema `public`.
--   * gen_random_uuid() is built into PostgreSQL 13+ (Supabase runs PG15+).
--   * Prices use numeric(10,2) — never floats — to avoid rounding errors.
-- ============================================================================

-- pgcrypto is pre-installed on Supabase; this line is a no-op safety net for
-- environments where it is missing (also provides gen_random_uuid on PG < 13).
create extension if not exists pgcrypto;

-- ============================================================================
-- TABLE: public.profiles
-- ----------------------------------------------------------------------------
-- One row per authenticated user, linked 1:1 to auth.users.
-- `role` is the application role; it can ONLY be changed by an admin
-- (see functions.sql: profiles_guard_self_update + policies.sql).
-- `is_active = false` deactivates an account (staff instantly lose their
-- elevated privileges — see is_admin()/is_staff() in functions.sql).
-- ============================================================================
create table if not exists public.profiles (
    id          uuid        primary key references auth.users (id) on delete cascade,
    full_name   text        not null,
    email       text        not null unique,
    role        text        not null default 'customer'
                            constraint profiles_role_check
                            check (role in ('customer', 'barista', 'admin')),
    is_active   boolean     not null default true,
    created_at  timestamptz not null default now()
);

comment on table public.profiles is
    'Application users. Created automatically by handle_new_user() on signup. Role changes require an administrator.';

-- ============================================================================
-- TABLE: public.products
-- ----------------------------------------------------------------------------
-- Menu items.
--   is_available = sold-out toggle  (row stays visible in the catalog)
--   is_active     = soft delete     (row hidden from the catalog entirely)
-- ============================================================================
create table if not exists public.products (
    id          uuid          primary key default gen_random_uuid(),
    name        text          not null,
    description text          not null default '',
    price       numeric(10,2) not null constraint products_price_check check (price >= 0),
    image_url   text          not null default '',
    category    text          not null default 'Specialty',
    is_available boolean      not null default true,
    is_active   boolean       not null default true,
    created_at  timestamptz   not null default now(),
    updated_at  timestamptz   not null default now()
);

comment on table public.products is
    'Menu items. is_available = temporary sold-out toggle; is_active = soft delete (hidden from catalog).';

-- ============================================================================
-- TABLE: public.orders
-- ----------------------------------------------------------------------------
-- One row per order. `tracking_ref` lets guests follow an order with a
-- reference only — no login, no personal data exposed (see track_order()).
-- `total_amount` is always computed server-side by create_order(); it is
-- never trusted from the client.
-- ============================================================================
create table if not exists public.orders (
    id           uuid          primary key default gen_random_uuid(),
    user_id      uuid          not null references public.profiles (id) on delete cascade,
    status       text          not null default 'pending'
                               constraint orders_status_check
                               check (status in ('pending', 'preparing', 'ready', 'completed', 'cancelled')),
    total_amount numeric(10,2) not null default 0 constraint orders_total_check check (total_amount >= 0),
    tracking_ref text          not null unique,
    created_at   timestamptz   not null default now(),
    updated_at   timestamptz   not null default now()
);

comment on table public.orders is
    'Customer orders. Status flow: pending -> preparing -> ready -> completed (or cancelled). Totals are server-computed only.';

-- ============================================================================
-- TABLE: public.order_items
-- ----------------------------------------------------------------------------
-- Line items with a PRICE SNAPSHOT taken at purchase time:
--   product_name / unit_price are copied from public.products when the order
--   is placed (by create_order()), so later menu edits never rewrite history.
--   product_id is kept for reference and becomes NULL if the product row is
--   deleted (on delete set null) — the snapshot columns keep the record usable.
-- ============================================================================
create table if not exists public.order_items (
    id           uuid          primary key default gen_random_uuid(),
    order_id     uuid          not null references public.orders (id) on delete cascade,
    product_id   uuid          references public.products (id) on delete set null,
    product_name text          not null,
    quantity     integer       not null constraint order_items_quantity_check
                               check (quantity > 0 and quantity <= 50),
    unit_price   numeric(10,2) not null constraint order_items_unit_price_check check (unit_price >= 0),
    subtotal     numeric(10,2) not null constraint order_items_subtotal_check check (subtotal >= 0)
);

comment on table public.order_items is
    'Order line items. product_name/unit_price are snapshots from purchase time — menu changes never alter past orders.';

-- ============================================================================
-- INDEXES
-- ----------------------------------------------------------------------------
-- create index if not exists keeps this section idempotent.
-- Note: orders.tracking_ref is indexed implicitly by its UNIQUE constraint.
-- ============================================================================
create index if not exists idx_orders_user_id     on public.orders (user_id);
create index if not exists idx_orders_status      on public.orders (status);
create index if not exists idx_orders_created_at  on public.orders (created_at desc);
create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_products_category  on public.products (category);
create index if not exists idx_products_is_active on public.products (is_active);

-- ============================================================================
-- END OF FILE 1 — continue with supabase/functions.sql
-- ============================================================================
