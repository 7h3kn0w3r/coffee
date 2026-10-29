-- ============================================================================
-- 7h3kn0w3r Coffee — Row Level Security Policies & Hardening
-- ----------------------------------------------------------------------------
-- File    : supabase/policies.sql   (FILE 3 of 3)
-- Purpose : Enables RLS on every table and defines the least-privilege
--           access matrix for guest / customer / barista / admin.
-- Run in  : Supabase SQL Editor (or `supabase db push` / psql)
-- Run order:
--     1) schema.sql      (tables)
--     2) functions.sql   (this file needs is_admin()/is_staff()/is_barista())
--     3) policies.sql    (this file)
--   Re-running is safe: every policy is dropped before being recreated.
--
-- How RLS decisions work in this kit:
--   * With RLS enabled and no matching policy, a command is DENIED by default.
--   * Multiple PERMISSIVE policies for the same command are OR-ed together.
--   * The table owner (postgres — used by the SQL Editor/dashboard) and the
--     service_role key are NOT subject to RLS. That is intentional: it is what
--     lets administrators promote staff from the dashboard (SETUP.md §4–5).
--   * SECURITY DEFINER RPCs in functions.sql bypass RLS on purpose; each one
--     re-checks permissions internally (is_admin()/is_staff()/auth.uid()).
-- ============================================================================

-- ============================================================================
-- STEP 1 — ENABLE ROW LEVEL SECURITY
-- ============================================================================
alter table public.profiles   enable row level security;
alter table public.products   enable row level security;
alter table public.orders     enable row level security;
alter table public.order_items enable row level security;

-- ============================================================================
-- STEP 2 — PROFILES
-- ----------------------------------------------------------------------------
-- Who can do what:
--   SELECT : a user sees their own row; staff (barista/admin) see all rows
--            (needed for the barista board to show customer names).
--   UPDATE : a user may edit their own row, but the
--            profiles_guard_self_update trigger (functions.sql §4) blocks
--            non-admins from touching role / is_active / email / id /
--            created_at — so nobody can promote themselves.
--            Admins may update anyone (role promotions, deactivations).
--   DELETE : admins only.
--   INSERT : no policy on purpose — profiles are created exclusively by the
--            handle_new_user() trigger on auth.users.
-- ============================================================================

-- SELECT — own row, or any row if staff.
drop policy if exists "profiles_select_own_or_staff" on public.profiles;
create policy "profiles_select_own_or_staff"
    on public.profiles
    as permissive
    for select
    to authenticated
    using (id = auth.uid() or public.is_staff());

-- UPDATE — own row only (column restrictions are enforced by the
-- profiles_guard_self_update trigger; RLS itself cannot compare OLD vs NEW).
drop policy if exists "profiles_update_own_name" on public.profiles;
create policy "profiles_update_own_name"
    on public.profiles
    as permissive
    for update
    to authenticated
    using (id = auth.uid())
    with check (id = auth.uid());

-- UPDATE — admins may update any profile (promote/demote, deactivate).
-- OR-ed with the policy above for admin users.
drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update"
    on public.profiles
    as permissive
    for update
    to authenticated
    using (public.is_admin())
    with check (true);

-- DELETE — admins only (deleting a profile cascades to its orders).
drop policy if exists "profiles_admin_delete" on public.profiles;
create policy "profiles_admin_delete"
    on public.profiles
    as permissive
    for delete
    to authenticated
    using (public.is_admin());

-- ============================================================================
-- STEP 3 — PRODUCTS
-- ----------------------------------------------------------------------------
-- Who can do what:
--   SELECT : everyone (guests included) sees catalogue rows that are not
--            soft-deleted. Admins additionally see soft-deleted rows so they
--            can manage/restore them — hence "is_active = true or is_admin()".
--            (is_admin() is executable by anon on purpose: this policy must
--            evaluate under the guest role; it returns a bare boolean.)
--   INSERT / DELETE : admins only.
--   UPDATE : admins (full row) OR baristas. Baristas are further restricted by
--            the products_guard_barista_update trigger (functions.sql §4) to
--            flipping is_available ONLY — RLS cannot compare OLD vs NEW rows,
--            so the trigger provides the "nothing else may change" guarantee.
-- ============================================================================

-- SELECT — catalogue for guests/customers; everything for admins.
drop policy if exists "products_public_select" on public.products;
create policy "products_public_select"
    on public.products
    as permissive
    for select
    to anon, authenticated
    using (is_active = true or public.is_admin());

-- INSERT — admins only.
drop policy if exists "products_admin_insert" on public.products;
create policy "products_admin_insert"
    on public.products
    as permissive
    for insert
    to authenticated
    with check (public.is_admin());

-- UPDATE — admins only (full control of every column).
drop policy if exists "products_admin_update" on public.products;
create policy "products_admin_update"
    on public.products
    as permissive
    for update
    to authenticated
    using (public.is_admin())
    with check (public.is_admin());

-- DELETE — admins only (hard delete; prefer is_active = false soft delete).
drop policy if exists "products_admin_delete" on public.products;
create policy "products_admin_delete"
    on public.products
    as permissive
    for delete
    to authenticated
    using (public.is_admin());

-- UPDATE — baristas may pass RLS, but the products_guard_barista_update
-- trigger rejects the statement unless ONLY is_available changed.
drop policy if exists "products_barista_availability_update" on public.products;
create policy "products_barista_availability_update"
    on public.products
    as permissive
    for update
    to authenticated
    using (public.is_barista())
    with check (public.is_barista());

-- ============================================================================
-- STEP 4 — ORDERS
-- ----------------------------------------------------------------------------
-- Who can do what:
--   SELECT : customers see their own orders; staff see all orders.
--   INSERT : a customer may only insert their own order with status 'pending'
--            (kept for direct inserts; the sanctioned path is the
--            create_order() RPC, which is SECURITY DEFINER and bypasses RLS).
--   UPDATE : staff only. Direct updates are additionally narrowed by the
--            column-level grants below; the sanctioned path is the
--            advance_order_status() RPC which enforces the state machine.
--   DELETE : no policy — nobody deletes orders through the API.
-- ============================================================================

-- SELECT — customers: own orders only.
drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own"
    on public.orders
    as permissive
    for select
    to authenticated
    using (user_id = auth.uid());

-- SELECT — staff: all orders (barista board / kitchen view).
drop policy if exists "orders_select_staff" on public.orders;
create policy "orders_select_staff"
    on public.orders
    as permissive
    for select
    to authenticated
    using (public.is_staff());

-- INSERT — own orders in 'pending' state only (direct inserts; prefer RPC).
drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own"
    on public.orders
    as permissive
    for insert
    to authenticated
    with check (user_id = auth.uid() and status = 'pending');

-- UPDATE — staff only.
drop policy if exists "orders_update_staff" on public.orders;
create policy "orders_update_staff"
    on public.orders
    as permissive
    for update
    to authenticated
    using (public.is_staff())
    with check (public.is_staff());

-- ----------------------------------------------------------------------------
-- COLUMN-LEVEL HARDENING (orders)
-- ----------------------------------------------------------------------------
-- RLS says WHO may update; column grants say WHAT may be written. Even if a
-- staff member PATCHes /rest/v1/orders directly, they can now only touch the
-- `status` column — never total_amount, tracking_ref, user_id or timestamps
-- (updated_at is refreshed by the orders_set_updated_at trigger regardless).
-- The advance_order_status() RPC is unaffected: SECURITY DEFINER functions
-- run as the owner and do not need these grants.
-- ----------------------------------------------------------------------------
revoke update on public.orders from anon;          -- guests: never
revoke update on public.orders from authenticated; -- drop the broad default
grant update (status) on public.orders to authenticated; -- staff: status only

-- Optional stricter posture (uncomment to disable direct updates entirely and
-- force everyone through the advance_order_status() RPC):
-- revoke update on public.orders from authenticated;

-- Optional hardening for direct INSERTs (uncomment to require the
-- create_order() RPC exclusively — without INSERT privilege on
-- total_amount/tracking_ref the NOT NULL columns make direct inserts fail):
-- revoke insert on public.orders from anon;
-- revoke insert on public.orders from authenticated;
-- grant insert (user_id, status) on public.orders to authenticated;

-- ============================================================================
-- STEP 5 — ORDER ITEMS
-- ----------------------------------------------------------------------------
-- Who can do what:
--   SELECT : customers see items of their own orders; staff see all items.
--   INSERT : only into one of the customer's OWN orders that is still
--            'pending' (kept symmetric with orders_insert_own).
--   UPDATE / DELETE : no policies at all — line items are immutable
--            snapshots; corrections happen via a new order.
-- ============================================================================

-- SELECT — items of the customer's own orders.
drop policy if exists "order_items_select_own" on public.order_items;
create policy "order_items_select_own"
    on public.order_items
    as permissive
    for select
    to authenticated
    using (
        exists (
            select 1
            from public.orders o
            where o.id = order_id
              and o.user_id = auth.uid()
        )
    );

-- SELECT — staff: all line items. (No dependency on the order row, so a
-- plain is_staff() check is enough.)
drop policy if exists "order_items_select_staff" on public.order_items;
create policy "order_items_select_staff"
    on public.order_items
    as permissive
    for select
    to authenticated
    using (public.is_staff());

-- INSERT — only into the customer's own, still-pending order.
drop policy if exists "order_items_insert_own" on public.order_items;
create policy "order_items_insert_own"
    on public.order_items
    as permissive
    for insert
    to authenticated
    with check (
        exists (
            select 1
            from public.orders o
            where o.id = order_id
              and o.user_id = auth.uid()
              and o.status = 'pending'
        )
    );

-- ============================================================================
-- STEP 6 — FINAL NOTES
-- ----------------------------------------------------------------------------
-- 1) FORCE ROW LEVEL SECURITY is deliberately NOT enabled:
--
--       -- alter table public.profiles   force row level security;
--       -- alter table public.products   force row level security;
--       -- alter table public.orders     force row level security;
--       -- alter table public.order_items force row level security;
--
--    FORCE would subject even the table owner (postgres — the SQL Editor /
--    dashboard) to RLS. The owner's requests carry no JWT, so auth.uid() is
--    NULL, is_admin() is false, and the promotion statements documented in
--    SETUP.md would silently update 0 rows. Application users (anon /
--    authenticated) are already fully covered by the policies above, and the
--    service_role key bypasses RLS by design. Only enable FORCE if you never
--    administer data through the dashboard or SQL Editor.
--
-- 2) Privilege summary after this file (effective for API roles):
--    guests (anon)         : SELECT active products; track_order() only.
--    customers             : SELECT/INSERT own orders + items; own profile.
--    baristas              : + all orders/items/profiles (read); update order
--                            status (status column only); toggle is_available.
--    admins                : + full product CRUD; full profile management;
--                            get_analytics(); order status updates.
-- ============================================================================

-- ============================================================================
-- END OF FILE 3 — the kit is complete. See supabase/SETUP.md for the full
-- walkthrough (auth setup, first admin, barista accounts, API reference).
-- ============================================================================
