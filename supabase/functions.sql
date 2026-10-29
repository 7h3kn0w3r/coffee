-- ============================================================================
-- 7h3kn0w3r Coffee — Functions, Triggers & Role Helpers
-- ----------------------------------------------------------------------------
-- File    : supabase/functions.sql   (FILE 2 of 3)
-- Purpose : Role helpers, signup trigger, updated_at triggers, guard triggers
--           and the security-definer RPCs used by the frontend.
-- Run in  : Supabase SQL Editor (or `supabase db push` / psql)
-- Run order:
--     1) schema.sql      (tables must exist first)
--     2) functions.sql   (this file)
--     3) policies.sql    (policies reference the helpers defined here)
--   Re-running this file is safe (create or replace / drop-if-exists).
-- Security model:
--   * Every SECURITY DEFINER function explicitly sets search_path = public and
--     fully qualifies object references (public.*, auth.*), so it cannot be
--     hijacked through search_path tricks.
--   * SECURITY DEFINER RPCs run as the table owner (postgres) and therefore
--     bypass RLS by design — that is why every RPC re-checks permissions
--     internally (is_admin()/is_staff()/auth.uid()) instead of relying on RLS.
--   * EXECUTE is granted to the smallest set of roles that needs it.
--     Note: is_admin() is executable by `anon` as well — it is referenced by
--     the "products_public_select" RLS policy which must evaluate under the
--     guest (anon) role. It only returns a boolean and leaks no data.
-- ============================================================================

-- ============================================================================
-- SECTION 1 — ROLE HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
-- Used inside RLS policies and RPC guards. SECURITY DEFINER + STABLE so they
-- are fast, safe to call from policies, and always see the true profile row
-- regardless of the caller's RLS context.
-- All three additionally require is_active = true: deactivating a staff
-- account in the dashboard instantly revokes its elevated privileges.
-- ============================================================================

-- Is the current user an administrator? -------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.profiles
        where id = auth.uid()
          and role = 'admin'
          and is_active = true
    );
$$;

-- Executable by anon + authenticated (needed for RLS policy evaluation
-- under the anon role, e.g. products_public_select). Boolean only — no leak.
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Is the current user staff (barista or admin)? -------------------------
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.profiles
        where id = auth.uid()
          and role in ('barista', 'admin')
          and is_active = true
    );
$$;

revoke execute on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;

-- Is the current user a barista (not admin)? ----------------------------
-- Used by policies.sql to let baristas toggle product availability while
-- admins keep full product control.
create or replace function public.is_barista()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.profiles
        where id = auth.uid()
          and role = 'barista'
          and is_active = true
    );
$$;

revoke execute on function public.is_barista() from public;
grant execute on function public.is_barista() to authenticated;

-- ============================================================================
-- SECTION 2 — SIGNUP TRIGGER: auth.users -> public.profiles
-- ----------------------------------------------------------------------------
-- Registration ALWAYS creates a 'customer'. No code path can register a
-- barista or admin — those roles can only be granted afterwards by an
-- administrator (see supabase/SETUP.md, sections 4 and 5).
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, email, full_name, role)
    values (
        new.id,
        new.email,
        -- Prefer the full_name supplied at signup; fall back to the local
        -- part of the email address.
        coalesce(
            nullif(new.raw_user_meta_data ->> 'full_name', ''),
            split_part(new.email, '@', 1)
        ),
        'customer'   -- hard-coded: signup can never grant staff roles
    );
    return new;
end;
$$;

-- NOTE: this trigger function must stay executable by PUBLIC (default) —
-- it is fired by Supabase Auth (supabase_auth_admin), which is neither
-- `anon` nor `authenticated`. Do not revoke its EXECUTE privilege.

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- ============================================================================
-- SECTION 3 — updated_at MAINTENANCE TRIGGER
-- ----------------------------------------------------------------------------
-- Keeps orders.updated_at / products.updated_at accurate on every UPDATE,
-- no matter which path performed it (RPC, direct SQL, dashboard).
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;
-- Invoker rights are sufficient: it only rewrites NEW row values, so it is
-- left with the default PUBLIC execute privilege.

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
    before update on public.orders
    for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
    before update on public.products
    for each row execute function public.set_updated_at();

-- ============================================================================
-- SECTION 4 — GUARD TRIGGERS (defense in depth for RLS)
-- ----------------------------------------------------------------------------
-- RLS policies decide WHO may touch a row; these triggers decide WHICH
-- COLUMNS may change. They are the robust replacement for "compare new vs
-- old" checks, which RLS WITH CHECK expressions cannot express (they never
-- see the OLD row).
-- Both guards only restrict real, signed-in, non-admin users. Sessions with
-- auth.uid() IS NULL (Supabase SQL Editor / dashboard / service_role) stay
-- unrestricted — that is what allows administrators to promote staff and
-- manage the catalogue from the dashboard. See SETUP.md sections 4–5.
-- ============================================================================

-- profiles: a non-admin may only edit their own full_name. Everything else
-- (role, is_active, email, id, created_at) is immutable for non-admins.
create or replace function public.profiles_guard_self_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if auth.uid() is not null and not public.is_admin() then
        if new.id is distinct from old.id then
            raise exception 'Profile id cannot be changed.';
        end if;
        if new.email is distinct from old.email then
            raise exception 'Email cannot be changed here. Use your authentication settings instead.';
        end if;
        if new.role is distinct from old.role then
            raise exception 'Role changes require an administrator.';
        end if;
        if new.is_active is distinct from old.is_active then
            raise exception 'Account status changes require an administrator.';
        end if;
        if new.created_at is distinct from old.created_at then
            raise exception 'created_at is immutable.';
        end if;
    end if;
    return new;
end;
$$;

drop trigger if exists profiles_guard_self_update_trigger on public.profiles;
create trigger profiles_guard_self_update_trigger
    before update on public.profiles
    for each row execute function public.profiles_guard_self_update();

-- products: a barista may ONLY flip is_available (sold-out toggle). Price,
-- name, category, images, soft delete etc. remain admin-only.
create or replace function public.products_guard_barista_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if auth.uid() is not null and not public.is_admin() then
        if new.id            is distinct from old.id
           or new.name        is distinct from old.name
           or new.description is distinct from old.description
           or new.price       is distinct from old.price
           or new.image_url   is distinct from old.image_url
           or new.category    is distinct from old.category
           or new.is_active   is distinct from old.is_active
           or new.created_at  is distinct from old.created_at
        then
            raise exception
                'Baristas may only toggle "is_available". Price, catalog and visibility changes require an administrator.';
        end if;
        -- new.updated_at is not compared: it is always overwritten by the
        -- products_set_updated_at trigger, never by the client.
    end if;
    return new;
end;
$$;

drop trigger if exists products_guard_barista_update_trigger on public.products;
create trigger products_guard_barista_update_trigger
    before update on public.products
    for each row execute function public.products_guard_barista_update();

-- ============================================================================
-- SECTION 5 — RPC: create_order(p_items jsonb)
-- ----------------------------------------------------------------------------
-- The ONLY sanctioned way to create an order. Atomic (single transaction —
-- any exception rolls everything back).
--   * requires a signed-in user with an active profile
--   * validates the payload (non-empty array of {product_id, quantity})
--   * locks each product row FOR UPDATE, validates active + not sold out
--   * snapshots product_name / unit_price from the DATABASE — client-supplied
--     prices or names are never trusted
--   * computes subtotals and the order total server-side
--   * mints a unique human-friendly tracking reference (7H3-XXXXXXXX)
-- Returns: {"order_id","tracking_ref","total_amount"}
-- ============================================================================

create or replace function public.create_order(p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_user_id      uuid    := auth.uid();
    v_profile      public.profiles;
    v_count        integer;
    v_index        integer;
    v_item         jsonb;
    v_product_id   uuid;
    v_quantity     integer;
    v_product      public.products;
    v_unit_price   numeric(10,2);
    v_subtotal     numeric(10,2);
    v_total        numeric(10,2) := 0;
    v_priced       jsonb   := '[]'::jsonb;   -- validated items, ready to insert
    v_tracking_ref text;
    v_order_id     uuid;
begin
    ------------------------------------------------------------------
    -- 1) Authentication & account checks
    ------------------------------------------------------------------
    if v_user_id is null then
        raise exception 'Not authenticated'
            using hint = 'You must be signed in to place an order.';
    end if;

    select * into v_profile from public.profiles p where p.id = v_user_id;
    if not found then
        raise exception 'Profile not found. Please contact support if this persists.';
    end if;
    if not v_profile.is_active then
        raise exception 'This account has been deactivated and cannot place orders.';
    end if;

    ------------------------------------------------------------------
    -- 2) Payload validation
    ------------------------------------------------------------------
    if p_items is null or jsonb_typeof(p_items) <> 'array' then
        raise exception 'Invalid order: "p_items" must be a JSON array of { product_id, quantity } objects.';
    end if;

    v_count := jsonb_array_length(p_items);
    if v_count < 1 then
        raise exception 'Invalid order: at least one item is required.';
    end if;
    if v_count > 100 then
        raise exception 'Invalid order: too many line items (maximum 100).';
    end if;

    ------------------------------------------------------------------
    -- 3) Validate every line item and snapshot prices from the database
    ------------------------------------------------------------------
    for v_index in 0 .. (v_count - 1) loop
        v_item := p_items -> v_index;

        -- shape check: must be an object carrying product_id + quantity
        if v_item is null
           or jsonb_typeof(v_item) <> 'object'
           or v_item -> 'product_id' is null
           or v_item -> 'quantity'  is null
        then
            raise exception 'Invalid item at position %: each item must be an object with "product_id" and "quantity".',
                v_index + 1;
        end if;

        -- product_id: must be a valid UUID
        begin
            v_product_id := (v_item ->> 'product_id')::uuid;
        exception when invalid_text_representation or numeric_value_out_of_range then
            raise exception 'Invalid item at position %: "product_id" is not a valid UUID.', v_index + 1;
        end;

        -- quantity: must be a whole number (also catches 2.5, "abc",
        -- and integers outside the int4 range with a readable message)
        begin
            v_quantity := (v_item ->> 'quantity')::integer;
        exception when invalid_text_representation or numeric_value_out_of_range then
            raise exception 'Invalid item at position %: "quantity" must be a whole number.', v_index + 1;
        end;
        if v_quantity < 1 or v_quantity > 50 then
            raise exception 'Invalid item at position %: "quantity" must be between 1 and 50 (got %).',
                v_index + 1, v_quantity;
        end if;

        -- Lock the product row until commit so the snapshot is consistent
        -- and two concurrent orders cannot both pass validation.
        select * into v_product
        from public.products
        where id = v_product_id
        for update;

        if not found then
            raise exception 'Product at position % does not exist.', v_index + 1;
        end if;
        if not v_product.is_active then
            raise exception 'Product "%" is no longer available.', v_product.name;
        end if;
        if not v_product.is_available then
            raise exception 'Product "%" is currently sold out.', v_product.name;
        end if;

        -- PRICE SNAPSHOT (from the database, never from the payload).
        -- Any extra client fields (name, price, ...) are ignored on purpose.
        v_unit_price := v_product.price;
        v_subtotal   := v_unit_price * v_quantity;
        v_total      := v_total + v_subtotal;

        v_priced := v_priced || jsonb_build_array(jsonb_build_object(
            'product_id',   v_product_id,
            'product_name', v_product.name,
            'quantity',     v_quantity,
            'unit_price',   v_unit_price,
            'subtotal',     v_subtotal
        ));
    end loop;

    ------------------------------------------------------------------
    -- 4) Mint a unique tracking reference: 7H3-XXXXXXXX (8 hex chars).
    --    Retries in the (astronomically unlikely) event of a collision.
    ------------------------------------------------------------------
    loop
        v_tracking_ref := '7H3-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
        exit when not exists (select 1 from public.orders o where o.tracking_ref = v_tracking_ref);
    end loop;

    ------------------------------------------------------------------
    -- 5) Insert the order, then its (already validated) line items.
    ------------------------------------------------------------------
    insert into public.orders (user_id, status, total_amount, tracking_ref)
    values (v_user_id, 'pending', v_total, v_tracking_ref)
    returning id into v_order_id;

    for v_index in 0 .. (jsonb_array_length(v_priced) - 1) loop
        v_item := v_priced -> v_index;
        insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, subtotal)
        values (
            v_order_id,
            (v_item ->> 'product_id')::uuid,
            v_item ->> 'product_name',
            (v_item ->> 'quantity')::integer,
            (v_item ->> 'unit_price')::numeric,
            (v_item ->> 'subtotal')::numeric
        );
    end loop;

    return jsonb_build_object(
        'order_id',     v_order_id,
        'tracking_ref', v_tracking_ref,
        'total_amount', v_total
    );
end;
$$;

comment on function public.create_order(jsonb) is
    'Atomically places an order. Prices/names are snapshotted server-side; totals are computed server-side. Authenticated only.';

-- Authenticated only — guests cannot order.
revoke execute on function public.create_order(jsonb) from public;
revoke execute on function public.create_order(jsonb) from anon;
grant execute on function public.create_order(jsonb) to authenticated;

-- ============================================================================
-- SECTION 6 — RPC: track_order(p_ref text)
-- ----------------------------------------------------------------------------
-- Guest-friendly order tracking with a tracking reference only. Safe for the
-- anon role. Returns ONLY non-sensitive fields — no email, no user id, no
-- internal order id. Case-insensitive lookup.
-- Returns SQL NULL when the reference does not match any order (the frontend
-- treats that as "not found"); blank input raises a friendly exception.
-- ============================================================================

create or replace function public.track_order(p_ref text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
    v_order record;
    v_items jsonb;
begin
    if p_ref is null or btrim(p_ref) = '' then
        raise exception 'Please enter your tracking reference (e.g. 7H3-AB12CD34).';
    end if;

    -- Case-insensitive lookup on the tracking reference.
    select o.id,
           o.tracking_ref,
           o.status,
           o.total_amount,
           o.created_at,
           o.updated_at,
           split_part(p.full_name, ' ', 1) as customer_first_name
      into v_order
      from public.orders o
      join public.profiles p on p.id = o.user_id
     where upper(o.tracking_ref) = upper(btrim(p_ref))
     limit 1;

    if not found then
        return null;   -- graceful "not found" — no data leak, no exception
    end if;

    -- Line items: name + quantity + subtotal only.
    select coalesce(
             jsonb_agg(
                 jsonb_build_object(
                     'product_name', i.product_name,
                     'quantity',      i.quantity,
                     'subtotal',      i.subtotal
                 ) order by i.product_name, i.id
             ),
             '[]'::jsonb
           )
      into v_items
      from public.order_items i
     where i.order_id = v_order.id;

    return jsonb_build_object(
        'tracking_ref',        v_order.tracking_ref,
        'status',              v_order.status,
        'total_amount',        v_order.total_amount,
        'created_at',          v_order.created_at,
        'updated_at',          v_order.updated_at,
        'items',               v_items,
        'customer_first_name', v_order.customer_first_name
    );
end;
$$;

comment on function public.track_order(text) is
    'Guest order tracking by reference. Anon-safe; returns no personal data beyond a first name. Returns NULL when not found.';

-- Explicitly shared with guests (anon) as well as signed-in users.
revoke execute on function public.track_order(text) from public;
grant execute on function public.track_order(text) to anon, authenticated;

-- ============================================================================
-- SECTION 7 — RPC: get_analytics()
-- ----------------------------------------------------------------------------
-- Admin-only revenue dashboard. Revenue counts COMPLETED orders only.
-- Buckets use date_trunc in the database timezone (UTC by default).
-- Returns:
--   today    : { orders, revenue, pending, completed, cancelled }   (created today)
--   daily    : last 7 days      [ { date, orders, revenue } ]
--   weekly   : last 6 weeks     [ { week_start (Monday), orders, revenue } ]
--   monthly  : last 6 months    [ { month (YYYY-MM), orders, revenue } ]
-- ============================================================================

create or replace function public.get_analytics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
    v_today   jsonb;
    v_daily   jsonb;
    v_weekly  jsonb;
    v_monthly jsonb;
begin
    -- Guard: administrators only (RLS is bypassed — this check is the gate).
    if not public.is_admin() then
        raise exception 'Admin access required'
            using hint = 'You must be signed in with an administrator account.';
    end if;

    ------------------------------------------------------------------
    -- Today: orders = ALL orders created today (any status).
    --        revenue = sum(total_amount) of COMPLETED orders created today.
    ------------------------------------------------------------------
    select jsonb_build_object(
               'orders',    count(*),
               'revenue',   coalesce(sum(o.total_amount) filter (where o.status = 'completed'), 0),
               'pending',   count(*) filter (where o.status = 'pending'),
               'completed', count(*) filter (where o.status = 'completed'),
               'cancelled', count(*) filter (where o.status = 'cancelled')
           )
      into v_today
      from public.orders o
     where o.created_at >= date_trunc('day', now());

    ------------------------------------------------------------------
    -- Daily: last 7 days (inclusive of today)
    ------------------------------------------------------------------
    with days as (
        select g::date as day
          from generate_series(
                   date_trunc('day', now()) - interval '6 days',
                   date_trunc('day', now()),
                   interval '1 day'
               ) as g
    ),
    stats as (
        select o.created_at::date as day,
               count(*) as orders,
               coalesce(sum(o.total_amount) filter (where o.status = 'completed'), 0) as revenue
          from public.orders o
         where o.created_at >= date_trunc('day', now()) - interval '6 days'
         group by o.created_at::date
    )
    select coalesce(
             jsonb_agg(
                 jsonb_build_object(
                     'date',    to_char(d.day, 'YYYY-MM-DD'),
                     'orders',  coalesce(s.orders, 0),
                     'revenue', coalesce(s.revenue, 0)
                 ) order by d.day
             ),
             '[]'::jsonb
           )
      into v_daily
      from days d left join stats s on s.day = d.day;

    ------------------------------------------------------------------
    -- Weekly: last 6 ISO weeks (week_start = Monday)
    ------------------------------------------------------------------
    with weeks as (
        select g::date as week_start
          from generate_series(
                   date_trunc('week', now()) - interval '5 weeks',
                   date_trunc('week', now()),
                   interval '1 week'
               ) as g
    ),
    stats as (
        select date_trunc('week', o.created_at)::date as week_start,
               count(*) as orders,
               coalesce(sum(o.total_amount) filter (where o.status = 'completed'), 0) as revenue
          from public.orders o
         where o.created_at >= date_trunc('week', now()) - interval '5 weeks'
         group by date_trunc('week', o.created_at)::date
    )
    select coalesce(
             jsonb_agg(
                 jsonb_build_object(
                     'week_start', to_char(w.week_start, 'YYYY-MM-DD'),
                     'orders',     coalesce(s.orders, 0),
                     'revenue',    coalesce(s.revenue, 0)
                 ) order by w.week_start
             ),
             '[]'::jsonb
           )
      into v_weekly
      from weeks w left join stats s on s.week_start = w.week_start;

    ------------------------------------------------------------------
    -- Monthly: last 6 months (label = YYYY-MM)
    ------------------------------------------------------------------
    with months as (
        select g::date as month_start
          from generate_series(
                   date_trunc('month', now()) - interval '5 months',
                   date_trunc('month', now()),
                   interval '1 month'
               ) as g
    ),
    stats as (
        select date_trunc('month', o.created_at)::date as month_start,
               count(*) as orders,
               coalesce(sum(o.total_amount) filter (where o.status = 'completed'), 0) as revenue
          from public.orders o
         where o.created_at >= date_trunc('month', now()) - interval '5 months'
         group by date_trunc('month', o.created_at)::date
    )
    select coalesce(
             jsonb_agg(
                 jsonb_build_object(
                     'month',  to_char(m.month_start, 'YYYY-MM'),
                     'orders', coalesce(s.orders, 0),
                     'revenue', coalesce(s.revenue, 0)
                 ) order by m.month_start
             ),
             '[]'::jsonb
           )
      into v_monthly
      from months m left join stats s on s.month_start = m.month_start;

    return jsonb_build_object(
        'today',    v_today,
        'daily',    v_daily,
        'weekly',   v_weekly,
        'monthly',  v_monthly
    );
end;
$$;

comment on function public.get_analytics() is
    'Admin-only analytics. Revenue is summed from COMPLETED orders only. Authenticated only; internal is_admin() guard.';

revoke execute on function public.get_analytics() from public;
revoke execute on function public.get_analytics() from anon;
grant execute on function public.get_analytics() to authenticated;

-- ============================================================================
-- SECTION 8 — RPC: advance_order_status(p_order_id uuid, p_status text)
-- ----------------------------------------------------------------------------
-- Staff-only (barista/admin) state machine:
--     pending   -> preparing | cancelled
--     preparing -> ready     | cancelled
--     ready     -> completed | cancelled
--     completed / cancelled  = terminal (no further transitions)
-- Customers can never call this (is_staff() guard). Updates only status and
-- updated_at; totals, items and tracking refs are untouchable from here.
-- Returns { order_id, status, updated_at }.
-- ============================================================================

create or replace function public.advance_order_status(p_order_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_current text;
    v_updated timestamptz;
begin
    -- Guard: staff only. Customers are rejected here.
    if not public.is_staff() then
        raise exception 'Staff access required'
            using hint = 'Only baristas and administrators can update order status.';
    end if;

    if p_order_id is null then
        raise exception 'Missing order id.';
    end if;
    if p_status is null then
        raise exception 'Missing target status.';
    end if;

    p_status := lower(btrim(p_status));
    if p_status not in ('preparing', 'ready', 'completed', 'cancelled') then
        raise exception 'Invalid target status "%".', p_status
            using hint = 'Allowed target statuses: preparing, ready, completed, cancelled.';
    end if;

    -- Lock the row so two baristas cannot race on the same order.
    select status into v_current
      from public.orders
     where id = p_order_id
       for update;

    if not found then
        raise exception 'Order % not found.', p_order_id;
    end if;

    -- Enforce the state machine (completed / cancelled are terminal).
    if not (
           (v_current = 'pending'   and p_status in ('preparing', 'cancelled'))
        or (v_current = 'preparing' and p_status in ('ready',     'cancelled'))
        or (v_current = 'ready'     and p_status in ('completed', 'cancelled'))
    ) then
        raise exception 'Invalid status transition: "%" -> "%" is not allowed.', v_current, p_status
            using hint = 'pending->preparing|cancelled, preparing->ready|cancelled, ready->completed|cancelled. "completed" and "cancelled" are terminal.';
    end if;

    update public.orders
       set status      = p_status,
           updated_at  = now()      -- also maintained by orders_set_updated_at
     where id = p_order_id
    returning updated_at into v_updated;

    return jsonb_build_object(
        'order_id',   p_order_id,
        'status',     p_status,
        'updated_at', v_updated
    );
end;
$$;

comment on function public.advance_order_status(uuid, text) is
    'Staff-only order state machine: pending->preparing->ready->completed (+ cancel). Enforces valid transitions.';

revoke execute on function public.advance_order_status(uuid, text) from public;
revoke execute on function public.advance_order_status(uuid, text) from anon;
grant execute on function public.advance_order_status(uuid, text) to authenticated;

-- ============================================================================
-- END OF FILE 2 — continue with supabase/policies.sql
-- ============================================================================
