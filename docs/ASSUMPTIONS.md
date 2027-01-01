# Project Assumptions & Technical Decisions Log

This document records all architectural decisions, package version selections, API assumptions, and open questions across the implementation phases of the **ClothesDev Admin Portal**.

> Sections 3 to 10 record the original mock-first build. Where they disagree with section 11, section 11 is right.

---

## 1. Tooling & Workspace Structure

- **Angular Version**: Angular 21.1.2 with Node v22.21.0.
- **Root Directory Workspace**: Scaffolding was initialized directly at the repository root (`ecommerce-MA-admin-portal`) instead of nested under a subfolder, allowing root-level `package.json`, `angular.json`, `docs/`, and `contribution.md` to remain unified.
- **Naming Convention Style**: `--file-name-style-guide=2016` is enforced to ensure filenames align strictly with the specification (`*.component.ts`, `*.page.ts`, `*.service.ts`, `*.guard.ts`, `*.api.ts`).
- **Test Runner**: Angular 21 `@angular/build:unit-test` runner utilizing Vitest with `jsdom`. All unit tests use Vitest assertion and spy APIs (`vi.fn()`, `vi.spyOn()`).

---

## 2. Dependencies & Version Alignments

- **`ngx-echarts`**: Pin to `^21.0.0` because `ngx-echarts@22.0.0` enforces peer dependency `@angular/core@>=22.0.0`.
- **`@tanstack/angular-table`** **v9**: Configured with `tableFeatures(stockFeatures)` and row models (`createCoreRowModel`, `createSortedRowModel`, `createPaginatedRowModel`, `createFilteredRowModel`) matching the v9 API.
- **ECharts Lazy Loading**: `provideEchartsCore({ echarts: () => import('echarts') })` is used in `app.config.ts` to keep the initial bundle lightweight and load ECharts dynamically only when chart components render.
- **Tailwind CSS**: Tailwind CSS v4 (`@tailwindcss/postcss`) with CSS-first configuration and `@import "tailwindcss";` in `src/styles.css`.
- **Mapbox GL & Angular CDK CSS**: Included via `@import "mapbox-gl/dist/mapbox-gl.css";`, `@import "@angular/cdk/overlay-prebuilt.css";`, and `@import "@angular/cdk/a11y-prebuilt.css";` in `src/styles.css`.

---

## 3. Shared UI Components (Phase 1)

- **`DataTable<T>`**:
  - Fully typed generic table component (`<T extends Record<string, any>>`).
  - Supports column sorting, global search filtering, and client/server pagination.
  - Built-in loading skeletons, error state alerts, and empty state illustrations.
- **`StatusBadge`**:
  - Universal status indicator mapping `OrderStatus` (`PAYMENT_PENDING`, `PAID`, `PROCESSING`, `DISPATCHED`, `DELIVERED`, `CANCELLED`) and stock levels to semantic Tailwind colors.
  - Accessible via `role="status"`.
- **`ConfirmDialog`** **&** **`ConfirmDialogService`**:
  - Modal confirmation dialog with standard and destructive (`danger: true`) variants.
  - Implements focus trap (`cdkTrapFocus`, `cdkTrapFocusAutoCapture`) and keyboard accessibility (`Escape` key cancellation).
  - Imperative service returns `Promise<boolean>`.
- **`ImageUpload`**:
  - Maximum upload size strictly limited to **5 MB**.
  - Non-image MIME types rejected before upload with user feedback.
  - Automatic client-side canvas conversion to WebP format before streaming to Supabase Storage bucket (`product-images`).

---

## 4. Environment & Security

- **Supabase Credentials**: Configured with placeholders in `src/environments/environment.ts` and `src/environments/environment.development.ts`. Real keys should be supplied prior to production deployment.
- **Role Verification**: In live mode `AuthService.isAdmin` uses the role in the backend profile (`ROLE_ADMIN`), never `user_metadata`.
- **Token Protection**: `authInterceptor` inspects destination URLs and only attaches `Authorization: Bearer <token>` when `req.url.startsWith(environment.apiBaseUrl)`, preventing any credential leakage to Mapbox GL or external endpoints.

---

## 5. API Assumptions (Phase 0 -> Phase 2-6)

| Method         | Path                                     | Intended Consumer        | Status / Note                                            |
| :------------- | :--------------------------------------- | :----------------------- | :------------------------------------------------------- |
| GET            | `/admin/analytics/summary`               | Dashboard KPI cards      | Completed in Phase 5 via AnalyticsApi & MockInterceptor  |
| GET            | `/admin/analytics/revenue?range=`        | Revenue chart            | Completed in Phase 5 via AnalyticsApi & MockInterceptor  |
| GET            | `/admin/products`                        | Product catalog table    | Completed in Phase 3 via CatalogApi & MockInterceptor    |
| POST / PUT     | `/admin/products[/{id}]`                 | Product editor           | Completed in Phase 3 via CatalogApi & MockInterceptor    |
| PATCH          | `/admin/variants/{id}/stock`             | Variant Stock Matrix     | Completed in Phase 3 via CatalogApi & MockInterceptor    |
| GET            | `/admin/orders?status=&page=`            | Orders table             | Completed in Phase 2 via OrdersApi & MockInterceptor     |
| POST           | `/admin/orders/{id}/transition`          | Order state pipeline     | Completed in Phase 2 via OrdersApi & MockInterceptor     |
| GET            | `/admin/orders/{id}/courier-suggestions` | Courier assignment       | Completed in Phase 2 & 4 via OrdersApi & MockInterceptor |
| POST           | `/admin/orders/{id}/assign-courier`      | Courier assignment       | Completed in Phase 2 & 4 via OrdersApi & MockInterceptor |
| GET            | `/admin/couriers`                        | Courier fleet directory  | Completed in Phase 6 via CouriersApi & MockInterceptor   |
| PATCH          | `/admin/couriers/{id}/shift`             | Courier shift toggle     | Completed in Phase 6 via CouriersApi & MockInterceptor   |
| POST           | `/admin/couriers`                        | Onboard new courier      | Completed in Phase 6 via CouriersApi & MockInterceptor   |
| GET            | `/admin/customers`                       | Customer directory       | Completed in Phase 6 via CustomersApi & MockInterceptor  |
| GET            | `/admin/customers/{id}`                  | Customer detail & orders | Completed in Phase 6 via CustomersApi & MockInterceptor  |
| GET / PUT      | `/admin/settings/profile`                | Store Profile            | Completed in Phase 6 via SettingsApi & MockInterceptor   |
| GET / POST     | `/admin/settings/api-keys`               | API Key Management       | Completed in Phase 6 via SettingsApi & MockInterceptor   |
| POST           | `/admin/settings/api-keys/{id}/reveal`   | Reveal API Key Secret    | Completed in Phase 6 via SettingsApi & MockInterceptor   |
| DELETE         | `/admin/settings/api-keys/{id}`          | Revoke API Key           | Completed in Phase 6 via SettingsApi & MockInterceptor   |
| GET / POST     | `/admin/settings/webhooks`               | Webhook Subscriptions    | Completed in Phase 6 via SettingsApi & MockInterceptor   |
| PATCH / DELETE | `/admin/settings/webhooks/{id}*`         | Webhook state/delete     | Completed in Phase 6 via SettingsApi & MockInterceptor   |

---

## 6. Pluggable Mock Layer & Phase 2 Decisions

- **In-Memory Mock Database (`MockDbService`)**:
  - Activated whenever `environment.useMockData === true`.
  - Maintains stateful in-memory records of orders, couriers, and products, allowing status transitions, stock updates, and assignments to persist during an active session.
  - Implements Spring Boot standard pagination response format (`content`, `totalElements`, `totalPages`, `size`, `number`).
- **Mock Interceptor (`mockInterceptor`)**:
  - Intercepts requests targeting `${environment.apiBaseUrl}/admin/orders*`, `/admin/products*`, and `/admin/variants*` before network dispatch.
  - Injects simulated 150ms network delay to ensure TanStack Query loading skeletons and pending button states behave realistically.
- **Orders Transition Pipeline & Drawer UI (`OrdersPage`** **&** **`OrderActionsComponent`)**:
  - Filter tabs for all order states (`ALL`, `PAYMENT_PENDING`, `PAID`, `PROCESSING`, `DISPATCHED`, `DELIVERED`, `CANCELLED`).
  - Action buttons strictly enforce `ORDER_TRANSITIONS` state machine rules.
  - Order cancellation mandates user confirmation via `ConfirmDialogService` with `danger: true`.
  - Courier assignment opens a modal with closest available couriers (simulated PostGIS calculation from backend/mock), providing distance and ETA.
  - Selecting an order opens a full slide-out order details drawer with item breakdown, customer phone, delivery address, and live action triggers.

---

## 7. Products & Multi-Variant Stock Matrix (Phase 3)

- **`VariantStockMatrixComponent`**:
  - Visual matrix table with color swatches bound to variant hex codes.
  - Inline stock editing: commits strictly on `change` (blur) or `Enter`. Keystrokes do not fire HTTP calls.
  - Negative and non-numeric inputs automatically clamped to `0`.
  - Inventory status badges (`Out of Stock`, `Low Stock`, `In Stock`) reflect saved server values.
  - Reverts field value and displays error banner if server mutation fails.
- **`ProductEditorPage`**:
  - Typed reactive form managing product metadata, category assignment, and dynamic variant FormArray.
  - Integrated with `ImageUploadComponent` for WebP conversion and Supabase upload.
  - Supports dual modes: creation (`/products/new`) and editing (`/products/:id/edit`).
- **`ProductsPage`**:
  - Filter by category (`ALL`, `Tops`, `Bottoms`, `Outerwear`, `Accessories`, `Footwear`).
  - Displays total variants, base price, total inventory units, and stock status.
  - Selecting a product opens the slide-out variant stock drawer to edit SKU quantities on the fly.

---

## 8. Live Dispatch & Fleet Tracking Map (Phase 4)

- **`FleetRealtimeService`**:
  - Connects to Supabase Realtime channel `fleet:telemetry` on event `location_update`.
  - Includes a simulated mock telemetry generator for local testing in Phnom Penh coordinates (`[104.9282, 11.5564]`), emitting dynamic coordinates, bearings, and battery levels every 2.5 seconds.
  - Strictly cleans up subscriptions, intervals, and memory on `disconnect()` and `ngOnDestroy()`.
- **`createCourierMarkerElement`**:
  - Pure DOM factory producing hardware-accelerated directional SVG marker pins with vehicle icons (🛵 / 🚐) and live speed tags.
- **`FleetTrackingMapComponent`**:
  - Built with Mapbox GL JS using `mapbox://styles/mapbox/dark-v11`.
  - Uses `Marker.setLngLat()` and `Marker.setRotation(bearing)` for smooth updates without DOM recreation.
  - Strictly code-split: Mapbox GL is isolated inside the lazy route chunk for `/dispatch` and does not inflate initial bundle size.
- **`DispatchMapPage`**:
  - Floating Telemetry Drawer showing active courier speed gauge, battery bar, heading, and assigned order details.
  - Unassigned Orders Queue allowing one-click auto-dispatch to the closest suggested courier.

---

## 9. Dashboard & Analytics Architecture (Phase 5)

- **`AnalyticsApi`**:
  - `getSummary()`: Retrieves gross revenue, active orders, online couriers, and low stock alert counters along with period percentage trends.
  - `getRevenueSeries(range)`: Retrieves daily revenue and order volume series for `'7d' | '30d' | '90d'`.
- **`StatCardComponent`**:
  - Reusable KPI metric card with loading pulse skeleton, trend percentage badge (emerald up arrow for positive, rose down arrow for negative), and custom SVG icons (`currency`, `orders`, `truck`, `alert`).
- **`RevenueChartComponent`**:
  - Interactive area line chart rendered via `ngx-echarts` and Apache ECharts.
  - Gradient fill from `rgba(37, 99, 235, 0.22)` to `rgba(37, 99, 235, 0.01)`, smooth curved stroke, and custom tooltip formatting with currency and order volume.
  - Range switchers (`7 Days`, `30 Days`, `90 Days`) driving dynamic TanStack Query cache keys.
  - Period summary bar displaying period gross revenue, order volume, and average order value.
- **`RecentOrdersComponent`**:
  - Displays recent transactions with status badges, customer names, formatted dates, and deep links into `/orders`.
- **`DashboardPage`**:
  - Orchestrates KPI cards, visual charts, recent activity feed, and quick operation buttons to jump to `/dispatch`, `/products/new`, and `/orders`.

---

## 10. Couriers, Customers & Settings Architecture (Phase 6)

- **`CouriersPage`**:
  - Fleet table with courier name, vehicle type badges (`🛵 Scooter`, `🚐 Delivery Van`), plate numbers, and battery progress bars.
  - Shift filter tabs (`All Fleet`, `On Shift`, `Off Shift`), vehicle filter (`All`, `Scooter`, `Van`), and search.
  - Shift toggle action calling `PATCH /admin/couriers/:id/shift` with reactive cache invalidation.
  - Onboard Courier modal form for rapid fleet registration.
- **`CustomersPage`**:
  - Customer directory displaying avatar, contact numbers, order count, lifetime spend, and joined date.
  - Customer detail slide-out drawer rendering order history and status badges.
  - Direct drill-down action navigating to `/orders?search=customerName`.
- **`SettingsPage`**:
  - Three-tab interface (`Store Profile`, `API Keys & Security`, `Webhooks`).
  - Store Profile form for address, contact information, currency, and delivery boundary radius.
  - API Key Security: secrets masked by default (`ma_live_••••••••••••9a7b`), explicit "Reveal" endpoint trigger, copy button, and destructive revocation with `ConfirmDialogService`.
  - Webhooks: endpoint registrations with events subscriptions, active state toggles, and deletion.

---

## 11. Live API Decisions (January 2027)

These follow the backend `development` branch. They have not yet been checked against a running backend (issue #31).

- **Delivery is manual.** The portal has no live courier tracking. `/dispatch` and `/couriers` redirect to the dashboard. "Mark delivered" runs the remaining backend status steps in order.
- **Paid KHQR orders** offer Refund, never Cancel. Cash orders can be cancelled before delivery and refunded after it.
- **Refunds do not send money.** Staff pay the customer first, then record the payout reference. The portal sends `restockInventory` only when staff change it; otherwise the backend decides.
- **Promotions** are read from either `active` or `isActive`. The backend most likely sends `active`.
- **Settings** has no API key or webhook tabs, because the backend has no endpoints for them.
- **Home banners** link to a department or to nothing. The mobile app opens no other link.
- **Categories** are loaded from `/admin/taxonomy/tree`. The backend must include that endpoint (backend issue #51) before this version is deployed.
- **Deleted shoppers** keep an address ending in `@deleted.invalid`. The portal shows "Deleted account" and hides their role and status controls.
- **Google sign-in** uses PKCE and returns to `/auth/callback`. Only `ROLE_ADMIN` accounts get in.
- **Sign-in** is real in every build: email and password or Google. The demo and pasted-token options are gone, and mock data is off. Supabase values come from `.env`, which only `npm start` and `npm run build` read. The mock layer and the unused courier code stay until the repo owner approves removing them (issue #31).
