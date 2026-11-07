# Admin Portal (Angular): Coding Agent Handoff

This file is the single brief for the coding agent. Read it fully before writing code. The feature spec lives in `ADMIN_PORTAL_ANGULAR_SPEC.md`. Where the two disagree, this handoff wins on process, the spec wins on feature behavior.

---

## 1\. Mission

Build the **MA E-Commerce Admin Portal** as an Angular app. Users are store managers, fulfillment staff and dispatchers. Main features:

1. Live dispatch map with courier telemetry.  
2. Product list with a variant stock matrix and inline stock editing.  
3. Order list with a strict state transition pipeline.  
4. Dashboard, couriers, customers, settings.

Out of scope: customer-facing apps, the Spring Boot backend, the database schema.

---

## 2\. Sources of Truth

| Topic | Authority |
| :---- | :---- |
| Database tables and columns | `DATABASE_CANONICAL_SCHEMA.md`. Never invent or redefine tables. |
| Feature behavior, code patterns | `ADMIN_PORTAL_ANGULAR_SPEC.md` |
| REST contracts | Spring Boot OpenAPI if available. Otherwise the assumptions in section 8, and flag them. |
| Permissions | Backend. The frontend guard is UX only. |

If something is missing or unclear, **do not guess silently**. Write the assumption in `docs/ASSUMPTIONS.md` and continue with the smallest safe choice.

---

## 3\. Stack (fixed)

- Angular, latest stable at project start. Check the installed version and use its current APIs.  
- Standalone components only. No NgModules.  
- Signals for state. `@if` / `@for` / `@switch` control flow. `input()`, `output()`, `viewChild()`.  
- Strict TypeScript. No `any`. Use `unknown` and narrow.  
- Tailwind CSS. Spartan UI for primitives, Angular CDK for overlays.  
- `@tanstack/angular-query-experimental` for server state. `@tanstack/angular-table` for tables.  
- ngx-echarts for charts. Mapbox GL JS used directly for the map.  
- `@supabase/supabase-js` for auth, storage and realtime.  
- `HttpClient` with functional interceptors. No Axios.  
- Tests: Jest or Karma/Jasmine (use the CLI default), Playwright for e2e.

If a package name or API has changed, check its docs, pick the closest current equivalent, and note it in `docs/ASSUMPTIONS.md`.

---

## 4\. Scaffold

```sh
ng new admin-portal --routing --style=css --ssr=false --strict
cd admin-portal
npm i @supabase/supabase-js mapbox-gl echarts ngx-echarts \
      @tanstack/angular-query-experimental @tanstack/angular-table
npm i -D tailwindcss @tailwindcss/postcss postcss @types/mapbox-gl
```

Then:

1. Configure Tailwind and design tokens in `src/styles.css`.  
2. Add Spartan UI per its install guide.  
3. Create `src/environments/environment*.ts` (see spec section 8).  
4. Create the folder layout from spec section 3\. Create empty files only when needed. Do not pre-create dead code.

---

## 5\. Coding Rules

**Components**

- `standalone: true` (or default if the version makes it implicit), `changeDetection: OnPush`.  
- Pages end with `.page.ts`. Reusable pieces end with `.component.ts`. Services end with `.service.ts`. API clients end with `.api.ts`.  
- Use `inject()`, not constructor parameters.  
- Keep templates small. Move logic into `computed()` or the class.  
- Always `track` by a stable id in `@for`.

**State**

- Server data lives in TanStack Query only. Do not copy it into signals.  
- UI state (filters, selected row, drawer open) lives in signals.  
- Realtime data lives in a service signal (see `FleetRealtimeService`).  
- Derived values use `computed()`. `effect()` is only for side effects like syncing a map.

**HTTP**

- All calls go through `HttpClient` services in `src/app/api/`. Components never call `HttpClient` directly.  
- Return typed responses. Define the model in `src/app/models/`.  
- Never send the auth token to non-API hosts.

**Security**

- Role check uses `app_metadata.role` only. Never `user_metadata`.  
- Never ship the Supabase service-role key.  
- Do not use `innerHTML` with API data. For map marker DOM, build elements with `createElement` and `textContent`.  
- No secrets in the repo. Env files hold public keys only.

**Style**

- Match the design in the spec: neutral palette, white cards, `rounded-xl`, thin borders, dark map.  
- Status colors: red \= out/failed, amber \= low/warning, emerald \= ok.  
- Every list and table needs loading, empty and error states.  
- Keyboard accessible. Buttons are `<button>`. Inputs have labels. Dialogs trap focus (CDK).

**Git**

- Small commits. One phase task per commit.  
- Message format: `feat(orders): add transition buttons`.

---

## 6\. Build Plan

Work in order. Finish each phase's acceptance checks before starting the next.

### Phase 0: Foundation

Tasks:

- Scaffold, Tailwind, Spartan, environments.  
- `supabase.client.ts` (one shared client).  
- `AuthService`, `adminGuard`, `LoginPage`, `UnauthorizedPage`.  
- `authInterceptor`, `errorInterceptor`, `app.config.ts`, `app.routes.ts` with lazy routes.  
- `AdminShellComponent` with sidebar, header, breadcrumbs, `<router-outlet>`.

Accept when:

- [ ] Unauthenticated user is redirected to `/login`.  
- [ ] Signed-in non-admin lands on `/unauthorized`.  
- [ ] Admin sees the shell and can navigate between empty pages.  
- [ ] API calls carry `Authorization: Bearer ...` only for the API host.  
- [ ] A 401 signs the user out and returns to `/login`.

### Phase 1: Shared UI

Tasks:

- `DataTable` (TanStack Table): sorting, pagination, column filters, loading/empty/error.  
- `StatusBadge`, `ConfirmDialog`, `ImageUpload` (drag and drop, WebP, direct to Supabase Storage).

Accept when:

- [ ] `DataTable` works with a typed row generic.  
- [ ] `ConfirmDialog` returns a promise or emits a result, and traps focus.  
- [ ] `ImageUpload` rejects non-image files and files over the size limit set in `ASSUMPTIONS.md`.

### Phase 2: Orders

Tasks:

- `OrdersApi` (list, get, transition).  
- `OrdersPage` with status filter, pagination, and `OrderActionsComponent`.  
- Use `ORDER_TRANSITIONS` from `models/order.ts` to render buttons.  
- `Cancel` uses `ConfirmDialog`.

Accept when:

- [ ] Only allowed actions appear for each status.  
- [ ] After a successful transition the list refreshes via query invalidation.  
- [ ] A backend rejection shows an error message and leaves the row unchanged.  
- [ ] `DISPATCHED` rows show a link to the live tracker.

### Phase 3: Products and Stock Matrix

Tasks:

- `CatalogApi` (product CRUD, variant stock update).  
- `ProductsPage` list.  
- `ProductEditorPage` using typed Reactive Forms, with image upload.  
- `VariantStockMatrixComponent` from the spec.

Accept when:

- [ ] Editing stock commits once on blur or Enter, not on every key.  
- [ ] Negative or non-numeric input is clamped to 0\.  
- [ ] Badge shows Out of Stock (0), Low Stock (under 5), In Stock, based on saved value.  
- [ ] Failed save reverts the field and shows an error.  
- [ ] Color swatch uses the variant hex code.

### Phase 4: Dispatch Map

Tasks:

- `FleetRealtimeService`, `FleetTrackingMapComponent`, `createCourierMarkerElement`.  
- Courier drawer: delivery, battery, speed, destination, ETA.  
- Unassigned order highlighting and the Assign flow. The backend returns the suggested courier.  
- `OrderRouteLayer`: line between courier and destination.

Accept when:

- [ ] Leaving the page removes the channel and the map. No leaked sockets (check in devtools).  
- [ ] Markers move and rotate using `setLngLat` and `setRotation`. No manual transform edits.  
- [ ] Courier count updates live.  
- [ ] Assign moves the order to `DISPATCHED` through the orders API.  
- [ ] Map still works with 200 couriers updating every few seconds. Throttle updates if it lags.

### Phase 5: Dashboard

Tasks:

- `AnalyticsApi`, `StatCard` (value plus percent trend), `RevenueChart` (ECharts), `RecentOrders`.

Accept when:

- [ ] Each card and chart has loading and error states.  
- [ ] Trend arrows and colors match the sign of the change.

### Phase 6: Couriers, Customers, Settings

Tasks:

- `CouriersPage` (onboarding, active shifts), `CustomersPage` (profile and order history), `SettingsPage` (store config, API keys display only).

Accept when:

- [ ] API keys are masked by default with an explicit reveal action.  
- [ ] Customer page links to their orders.

### Phase 7: Hardening

Tasks:

- Unit tests for services, guard, interceptors, `ORDER_TRANSITIONS`, stock matrix.  
- Playwright e2e: login, order transition, stock edit.  
- Lint, strict build, bundle check, Lighthouse accessibility pass.

Accept when:

- [ ] `ng build` passes with no warnings you can fix.  
- [ ] Lazy routes confirmed in the build output. Mapbox only loads on the dispatch route.  
- [ ] Tests pass in CI.

---

## 7\. Data Contracts (frontend models)

```ts
// models/courier.ts
export type VehicleType = 'SCOOTER' | 'VAN';

export interface CourierTelemetry {
  courierId: string;
  latitude: number;
  longitude: number;
  bearing: number;        // degrees 0..359
  speedKmh: number;
  batteryPercent: number;
  vehicleType: VehicleType;
  orderId?: string;
  updatedAt: string;      // ISO 8601
}
```

```ts
// models/product.ts
export interface ProductVariant {
  id: string;
  productId: string;
  colorName: string;
  colorHex: string;       // e.g. "#1A1A1A"
  size: string;
  sku: string;
  stockQuantity: number;
}
```

```ts
// models/order.ts
export type OrderStatus =
  | 'PAYMENT_PENDING' | 'PAID' | 'PROCESSING'
  | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
```

Field names above are frontend-side. Map to database names using `DATABASE_CANONICAL_SCHEMA.md` and the real API responses. If they differ, adapt in the `*.api.ts` layer, not in components.

---

## 8\. API Assumptions (verify against OpenAPI)

Base: `{apiBaseUrl}` \= `/api/v1`. All admin routes require `ROLE_ADMIN`.

| Method | Path | Purpose |
| :---- | :---- | :---- |
| GET | `/admin/analytics/summary` | KPI cards |
| GET | `/admin/analytics/revenue?range=` | Revenue series |
| GET | `/admin/products` | List, paged |
| POST / PUT | `/admin/products[/{id}]` | Create / update |
| PATCH | `/admin/variants/{id}/stock` | Body: `{ "stockQuantity": number }` |
| GET | `/admin/orders?status=&page=` | List, paged |
| POST | `/admin/orders/{id}/transition` | Body: `{ "to": OrderStatus }` |
| GET | `/admin/orders/{id}/courier-suggestions` | Closest available couriers (PostGIS on backend) |
| POST | `/admin/orders/{id}/assign-courier` | Body: `{ "courierId": string }` |
| GET | `/admin/couriers` | Courier list and shifts |
| GET | `/admin/customers` | Customer list |

These are guesses. If the real API differs, update the `*.api.ts` files and log the change in `docs/ASSUMPTIONS.md`.

---

## 9\. Realtime Contract

- Channel: `fleet:telemetry` (Supabase Realtime broadcast).  
- Event: `location_update`.  
- Payload: `CourierTelemetry`.  
- If the channel requires auth, use the user's session and ask the backend team for the policy. Do not open it to anon.

---

## 10\. Definition of Done (whole project)

- [ ] All phase acceptance checks are ticked.  
- [ ] No `any`, no `console.log`, no commented-out code.  
- [ ] Every page has loading, empty and error states.  
- [ ] Role guard uses `app_metadata`. No service-role key anywhere.  
- [ ] README explains setup, env vars, scripts and folder layout.  
- [ ] `docs/ASSUMPTIONS.md` lists every guess and open question.

---

## 11\. Known Risks

| Risk | Handling |
| :---- | :---- |
| Spartan UI or TanStack Angular adapters change their API (some are experimental) | Pin versions. Wrap them in `shared/` components so the app code stays stable. |
| Many courier updates cause map jank | Batch updates with `requestAnimationFrame`, throttle per courier. |
| Backend transition rules differ from the table in the spec | Backend wins. Update `ORDER_TRANSITIONS` and note it. |
| `CANCELLED` state is not in the original order flow | Confirm with backend before shipping the Cancel button. |
| Mapbox token exposure | Use a public token with URL restrictions. |

---

## 12\. Prompt to Start the Agent

Copy this into the coding agent:

```
You are a senior Angular developer. Build the MA E-Commerce Admin Portal.
Read ADMIN_PORTAL_AGENT_HANDOFF.md first, then ADMIN_PORTAL_ANGULAR_SPEC.md.
Follow the phases in order. Finish each phase's acceptance checks before moving on.
Use standalone components, Signals, OnPush, strict TypeScript, no any.
Do not invent database tables. Log every assumption in docs/ASSUMPTIONS.md.
After each phase, give me a short summary: what you built, what you assumed, what is left.
Start with Phase 0.
```

