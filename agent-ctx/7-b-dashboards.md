# Task 7-b — Role Dashboards (Customer / Barista / Admin)

## Status: COMPLETE ✅

## Files created (the only files touched)

1. `src/components/coffee/dashboards/customer-dashboard.tsx` — `export function CustomerDashboard()`
2. `src/components/coffee/dashboards/barista-dashboard.tsx` — `export function BaristaDashboard()`
3. `src/components/coffee/dashboards/admin-dashboard.tsx` — `export function AdminDashboard()`

All three are `"use client"` components imported by name from `src/app/page.tsx` for hash routes
`#/customer`, `#/barista`, `#/admin`.

## What was built

### CustomerDashboard
- `useRequireRole()` (any signed-in user); LoadingBlock while session loads; `null` when not allowed.
- Stats row (2/4 cols, blob-border cards): total orders, active orders (pending+preparing+ready),
  completed, total spent (sum of completed totals, `formatMoney`).
- "My orders" list from `GET /api/orders` (customers automatically get only their own).
  Each order is a blob card (StatusBadge, timeAgo, total, mono caramel tracking ref, "2× Name" summary).
- Click → Dialog receipt: item table (name/qty/unit/subtotal), total, ref + copy button
  (clipboard API with execCommand fallback + toast), "Track this order" → `navigate(/track?ref=…)`,
  timestamps. List capped at `max-h-[32rem] overflow-y-auto custom-scroll`.
- Auto-refresh: 8s interval **only while an order is active**, skipped when `document.hidden`,
  cleaned up on unmount/when inactive. Empty state → "Browse the menu" → `/menu`.

### BaristaDashboard (dark board)
- `useRequireRole("barista", "admin")`. Whole view is a `bg-espresso text-cream texture-dots`
  full-bleed dark band (`min-h-dvh`), PageShell inside, DashboardHeading dark.
- LIVE indicator (`animate-live` caramel dot) + manual refresh (spinning RefreshCw while fetching).
- Dark stat cards: Pending / Preparing / Ready / Completed today (completed = status completed
  AND updatedAt is local today; analytics API is admin-only so this is computed client-side).
- Polling every 6s (interval, `document.hidden` skip, cleanup). All orders fetched once, grouped
  client-side into 3 board columns (pending/preparing/ready) with count badges; cards show ref,
  customer, timeAgo, items, divider, total + status-specific action buttons
  (Start preparing / Mark ready / Mark completed + destructive Cancel via AlertDialog).
  PATCH `/api/orders/{id}` → toast `Order REF → status` → refetch; 400s surfaced as destructive toasts.
- Order click → dark detail Dialog with the same big actions. Empty column → dashed
  "No {status} orders — enjoy the calm." Recently finished: latest 8 completed/cancelled rows in
  `max-h-72 custom-scroll`. No admin analytics/user management anywhere in this view.

### AdminDashboard (tabs cockpit)
- `useRequireRole("admin")`. Pill Tabs (Overview / Orders / Products / Users), active tab
  `bg-espresso text-cream rounded-full`.
- **Overview**: `GET /api/admin/analytics?tzOffset={getTimezoneOffset()}`; 5 stat cards
  (orders/revenue/pending/completed/cancelled, "today" captions, caramel revenue accent);
  THREE pure-CSS `BarChart`s (reusable local component, `dark?` prop, div bars with
  `(value/max)*100%` heights, min 4%/2%, espresso→coffee gradient, caramel peak bar, hover value
  tooltip + title attr, labels via formatDayLabel/formatMonthLabel, order-count captions,
  peak label + `border-b-2 border-espresso/20` baseline); each chart in a Card with period total.
- **Orders**: filter Card (status Select incl. `all`, from/to date Inputs, Clear filters) →
  `buildPath("/api/orders", …)`; shadcn Table (min-w, `max-h-[32rem] custom-scroll`,
  `hover:bg-cream-dark/40` rows) with Date/Customer/Items(`n items — First +k`)/Total/Status/View;
  View → order detail Dialog (items table, totals, ref, timestamps).
- **Products**: `GET /api/products?all=1`; grid of blob cards (blob-frame thumb, category Badge,
  price, availability Switch → immediate PATCH + "Marked available/sold out" toast, "Sold out"
  amber + "Inactive" muted badges, Edit + destructive-outline Delete); "Show inactive" Switch
  (default on); shared `ProductEditor` Dialog for add/edit (name/description/price/imageUrl with
  live blob preview/category Select from PRODUCT_CATEGORIES incl. current custom value/isAvailable;
  validation name ≥2 & price > 0; single-flight submit; toasts; refetch; close) and delete
  AlertDialog ("Deactivate product?" — explains soft delete) → DELETE → toast + refetch.
- **Users**: `GET /api/admin/users`; caption "Customers register themselves…"; table with
  Avatar initials + role badge (customer/barista/admin brand badge classes), Email, Role Select
  (→ admin requires "Grant admin access?" AlertDialog; other changes PATCH immediately),
  Status Switch (deactivation requires "Deactivate account?" AlertDialog explaining session
  revocation; own row disabled with "This is you" tooltip), Orders count, Joined (formatDate).
  All PATCH failures (e.g. last-admin guard, self-role guard) → destructive toast with the
  server message, then users refetched to resync controls.

## Verification
- `bunx tsc --noEmit`: **zero errors in the 3 dashboard files**.
- `bunx eslint src/components/coffee/dashboards/`: **clean** (0 errors, 0 warnings).
- `GET /` compiles and serves 200; dev.log shows no compile errors for these files.
- Stale `tsconfig.tsbuildinfo` was deleted during verification — it was masking real errors
  project-wide (a phantom `shared.tsx TS1005` came from it).

## Notes for other agents
- **Pre-existing/foreign issues NOT touched (not my files):**
  - `src/app/api/orders/route.ts:173` — TS2345: POST handler passes `lines` (no `id`) to
    `serializeOrder` whose items param requires `id`. Runtime is fine; the *type* needs
    `id?: string` or the lines need ids. Belongs to the API task.
  - `examples/websocket/*`, `skills/*` — missing deps / pre-existing TS errors (excluded from
    eslint, but included in tsconfig).
  - `navbar.tsx` has a `react-hooks/set-state-in-effect` lint error; `shared.tsx:212` and
    `session-provider.tsx:107` have unused-eslint-disable warnings (all outside my scope).
- Lint gotcha for everyone: `react-hooks/set-state-in-effect` (react-hooks v6) flags
  `void load()` inside `useEffect` where `load` is a useCallback that setStates — but
  inconsistently. The accepted pattern is:
  `useEffect(() => { void (async () => { await load(); })(); }, [load]);`
  All dashboard fetch effects use this shape.
- Radix `TabsTrigger` **requires** `value` (easy to miss — tsc reports it as `TabsTriggerProps`).

## Conventions used (for consistency)
- Fetch-on-mount: `const [data, setData] = useState<T | null>(null)` + `load` useCallback;
  render order: `loadError → data===null skeleton → empty → content` (keeps TS narrowing happy).
- Polling: `window.setInterval` with `document.hidden` guard, cleanup on unmount.
- Dialogs derive `order` from the live list by `selectedId` so they auto-update after refetch.
- Destructive actions always via AlertDialog; every success/failure toasted; icon-only/interactive
  elements carry aria-labels; lists capped with `custom-scroll`.
