# Angular–Spring Boot Frontend-Only API Integration Roadmap

**Frontend Repository**: `ecommerce-MA-admin-portal` (Angular 21)
**Backend Repository**: `ecommerce-MA-backend` (Spring Boot 4.1.2, Java 21)
**Backend API Base Path**: `/api/v1`

> **Strict Boundary**: The existing Spring Boot backend is the immutable source of truth. **Zero backend modifications** are permitted (no Java files, no `application*.properties`, no CORS/security config edits, no database migrations, no new backend endpoints). All backend operational prerequisites (CORS origins, Supabase JWT mode, admin DB role seeding, Storage service-role credentials, Bakong token) are owned and configured externally by the backend owner.

---

## Status Classification Legend

Every finding and contract item in this document is explicitly labeled:

- **[Verified]** — Confirmed directly by inspecting actual frontend or backend source code.
- **[Unverified]** — Cannot be confirmed from source alone; requires runtime verification or external confirmation before relying on it.
- **[Blocked]** — Cannot proceed in live runtime testing until an external prerequisite is fulfilled by the backend owner.
- **[Unsupported]** — Confirmed absent from backend Java source code; no corresponding backend endpoint or field exists.

---

## 1. Project Integration Overview

The Angular Admin Portal currently runs in development with `environment.useMockData = true` (`[Verified]` in `src/environments/environment.development.ts`), routing all HTTP calls through `mockInterceptor` and `MockDbService`. Meanwhile, the Spring Boot backend already implements core e-commerce admin APIs for dashboard analytics, taxonomy, products, variants/stock, orders, payments, refunds, users, promotions, reviews, storefront banners, and store settings (`[Verified]` across `backend/src/main/java/com/ma/backend/modules/**`).

However, the frontend was originally built against an earlier mocked contract that diverges systematically from the real backend:
1. **Response Envelopes & Pagination**: Backend wraps responses in `SuccessResponse<T>` or `PaginationResponse<T[]>` (with 1-based `page` and `payload` array), whereas all 9 frontend API services expect raw unwrapped JSON and 0-based Spring `Page<T>` (`content`, `number`) (`[Verified]`).
2. **Authentication Authority**: Frontend checks Supabase JWT `app_metadata.role`, whereas backend ignores JWT role claims and enforces PostgreSQL `public.users.role` (`[Verified]`).
3. **Endpoint & DTO Divergences**: Almost every module has path, method, query parameter, request body, or response DTO mismatches (including delta-based vs absolute stock updates, multipart vs JSON product creation, dedicated order action endpoints vs generic `/transition`, and omitted `variants` in product listings) (`[Verified]`).
4. **Unsupported Modules**: Couriers/Dispatch (`modules/delivery`), Developer API Keys, Webhooks, and Review approval/flagging moderation have no backend Java implementation (`[Unsupported]`, `[Verified]`).

This roadmap defines a safe, 12-phase frontend-only adaptation plan with strict per-phase review and approval gates.

---

## 2. Confirmed Frontend and Backend Architecture

### Frontend (`ecommerce-MA-admin-portal`) — `[Verified]`
- **Framework**: Angular `21.1.0`, TypeScript `~5.9.2`, standalone components, Signals, `OnPush`, zone-based change detection (`package.json`, `src/app/app.config.ts`).
- **State & Tables**: `@tanstack/angular-query-experimental` `^5.107.1` (`staleTime: 30_000`, `retry: 1`), `@tanstack/angular-table` `^9.3.1` (`DataTableComponent` currently supports client-side pagination/sorting/filtering only).
- **UI & Visualization**: Tailwind CSS `^4.3.5`, `@spartan-ng/brain` `^1.9.0`, `echarts` `^6.1.0` + `ngx-echarts` `^21.0.0`, `mapbox-gl` `^3.34.2`.
- **Auth SDK**: `@supabase/supabase-js` `^2.119.0` (`src/app/core/supabase.client.ts`).
- **Testing**: Vitest `^4.0.8` via `@angular/build:unit-test`.
- **HTTP Pipeline**: `provideHttpClient(withInterceptors([authInterceptor, errorInterceptor, mockInterceptor]))` (`src/app/app.config.ts`).
- **Existing API Services (`src/app/api/`)**: `analytics`, `catalog`, `couriers`, `customers`, `orders`, `promotions`, `reviews`, `settings`, `taxonomy`.
- **Existing Feature Routes (`src/app/app.routes.ts`)**: `/login`, `/unauthorized`, and `adminGuard`-protected `/dashboard`, `/products`, `/products/new`, `/products/:id`, `/products/:id/edit`, `/categories`, `/inventory`, `/orders`, `/dispatch`, `/couriers`, `/customers`, `/promotions`, `/reviews`, `/settings`.

### Backend (`ecommerce-MA-backend`) — `[Verified]`
- **Framework**: Spring Boot `4.1.2`, Java `21`, Spring Data JPA, Hibernate Spatial (PostGIS), Flyway (`V1`–`V1_12`), MapStruct `1.6.3`, Caffeine Cache, SpringDoc OpenAPI Scalar (`3.2.0` at `/scalar` and `/v3/api-docs`) (`backend/pom.xml`).
- **Security (`SecurityConfig.java`)**: Stateless `SessionCreationPolicy.STATELESS`, CSRF disabled.
  - `/api/v1/admin/**` requires `ROLE_ADMIN` (`SecurityConfig` + `@PreAuthorize("hasRole('ADMIN')")`).
  - Public (`permitAll`): `/actuator/health`, `/actuator/info`, `/v3/api-docs/**`, `/scalar/**`, `GET /api/v1/catalog/**`, `GET /api/v1/storefront/**`, `GET /api/v1/recommendations/**`, `POST /api/v1/recommendations/events`.
  - Dual security mode via `app.security.mode`: `dev-basic` (default in `application.properties` and `application-local.properties`) vs `supabase-jwt` (`application-supabase.properties`, `jws-algorithms=ES256`).
  - No `/auth/login` or `/auth/logout` endpoints exist (`[Verified]`).
- **CORS (`CorsConfig.java`)**: Maps `/api/**`; allows `GET, POST, PUT, PATCH, DELETE, OPTIONS`; allowed headers `Authorization, Origin, Content-Type, Accept, X-Request-ID, Idempotency-Key`; exposed headers `Location, X-Request-ID`; `allowCredentials = false`; default origins `http://localhost:5173,http://localhost:3000,http://localhost:9000` (configured via `APP_CORS_ALLOWED_ORIGINS`).
- **Storage (`SupabaseStorageService.java`)**: Server-side upload to Supabase bucket `catalog-media` using backend `supabase.url` + `supabase.service-role-key`; validates magic bytes for `image/jpeg`, `image/png`, `image/webp`; max 5 MB per file, max 8 images per product, max 45 MB multipart request.
- **Database RLS (`V1_2__security_and_rls_guardrails.sql`)**: Revokes mutations from Supabase `anon`/`authenticated` and enables RLS with zero public policies across all 24 `public` tables—all application mutations must go through Spring Boot.

---

## 3. Verified API Contracts and Known Mismatches

### Global Envelope & Error Contracts — `[Verified]`
| Contract | Backend Source (`com.ma.backend.common.*`) | Frontend Current Expectation | Mismatch / Required Adaptation |
| :--- | :--- | :--- | :--- |
| **Success Envelope** | `SuccessResponse<T>`: `{ statusCode: number, message: string, timestamp: string, payload?: T }` | Raw `T` directly | Explicit envelope unwrapping via strict type guard (never duck-typing solely on `'payload' in res`). |
| **Pagination Envelope** | `PaginationResponse<List<T>>`: `{ statusCode, message, page (1-based!), size, totalElements, totalPages, first, last, empty, hasNext, hasPrevious, timestamp, payload: T[] }` | `PagedResponse<T>`: `{ content: T[], totalElements, totalPages, size, number (0-based) }` | Normalize `payload -> content` and `page - 1 -> number`. Keep outgoing `?page=` 0-based for Spring `Pageable`. |
| **204 No Content** | Returned by status toggles, deletes, reorders, stock adjustments (`ResponseEntity.noContent().build()`) | Several services expect updated entity JSON (`ProductVariant`, `Promotion`) | Handle `204` / `null` body cleanly and trigger query invalidation/refetch. |
| **Error Envelope** | `ErrorResponse`: `{ statusCode, message, error, details?: Record<string, string>, timestamp, path }` (`400`, `401`, `403`, `404`, `405`, `409`, `413`, `415`, `429`, `500`, `503` + optional `Retry-After`) | `errorInterceptor` only redirects `401`/`403` and re-throws raw `HttpErrorResponse` | Normalize into typed `ApiError` carrying `status`, `code`, `message`, `fieldErrors` (`details`), `path`, `requestId`, `retryAfterSeconds`. |

### Module-by-Module Contract Mismatches — `[Verified]`
| Module | Current Frontend Contract | Actual Backend Contract | Status |
| :--- | :--- | :--- | :--- |
| **Auth / Role** | Checks Supabase `session.user.app_metadata.role`; `onAuthStateChange` ignores `null` sessions | `GET /api/v1/users/me` returns authoritative PostgreSQL `role` (`ROLE_ADMIN`) and `active`; JWT role claims are ignored | **[Verified] Mismatch** |
| **Dashboard** | `GET /admin/analytics/summary`, `GET /admin/analytics/revenue?range=30d`; expects `activeCouriers`, `*ChangePercent`, secondary category line | `GET /api/v1/admin/dashboard/summary?lowStockThreshold=5`, `GET /api/v1/admin/dashboard/analytics?from=&to=&timezone=`, `GET /api/v1/admin/dashboard/top-products`; no `activeCouriers`, no `%` deltas, sparse `dailySales` dates | **[Verified] Mismatch** |
| **Taxonomy** | `GET /admin/taxonomy/tree`, `POST /admin/taxonomy/categories` (`deptId`), `POST /admin/taxonomy/subcategories` (`catId`) | Public reads: `GET /api/v1/catalog/departments`, `/departments/{id}/categories`, `/categories/{id}`, `/categories/{id}/subcategories` (no tree endpoint; flat responses omit parent FKs). Admin writes: `POST/PUT/DELETE/PATCH /api/v1/admin/{departments,categories,subcategories}` (`departmentId`, `categoryId`) | **[Verified] Mismatch** |
| **Products** | `GET /admin/products?category=&search=`, JSON `POST /admin/products`, `PUT /admin/products/{id}` with variants, `string` IDs, `images: string[]`, expects `variants[]` in list; direct Supabase upload to `product-images` | `GET /api/v1/admin/products?searchTerm=&departmentId=&categoryId=&subcategoryId=&active=...` (**omits `variants`**, **omits `isActive`**, `id: Integer`, `images: ProductImageResponse[]`). `POST /api/v1/admin/products` consumes **`multipart/form-data`** (`product` JSON + `images` files). `PUT /api/v1/admin/products/{id}` ignores `variants`. Separate variant & image endpoints exist. | **[Verified] Mismatch** |
| **Inventory / Stock** | `InventoryPage` flattens `GET /admin/products` `variants`; `PATCH /admin/variants/{id}/stock` sends `{ stockQuantity: absolute }` | No global variant list endpoint (**[Unsupported]**). `PATCH /api/v1/admin/products/variants/{variantId}/stock` takes `{ quantity: Integer }` as a **DELTA (`+=`)** and returns `204` (`ProductServiceImpl.java:459`). | **[Verified] Critical Mismatch** |
| **Orders** | `POST /admin/orders/{id}/transition` `{ to }`; expects `items[]`, `customerName`, `deliveryAddress` on list rows; allows `PAID -> REFUNDED` on all orders; calls courier suggestions/assign | Dedicated endpoints: `POST /api/v1/admin/orders/{id}/{process,ready-for-pickup,dispatch,out-for-delivery,deliver,cancel,refund}` with optional `{ note }`. List returns `OrderSummaryResponse` (no `items`, `customerName`, or `deliveryAddress`); detail via `GET /api/v1/admin/orders/{id}`. Filter uses `orderNumber` (partial match) and `customerId`, not free-text `search`. **COD cannot be refunded before `DELIVERED`** (`OrderServiceImpl.java:217`). Payment verify via `POST /api/v1/admin/payments/{orderId}/reconcile`. | **[Verified] Mismatch** |
| **Customers / Users** | `GET /admin/customers`, `GET /admin/customers/{id}` expecting `totalOrders`, `lifetimeSpend`, `recentOrders[]` | `GET /api/v1/admin/users?searchTerm=&role=&active=`, `GET /api/v1/admin/users/{userId}`, `PATCH /{userId}/role`, `PATCH /{userId}/status`. Admin user endpoints return `ordersCount: null`, no `lifetimeSpend`, no `recentOrders[]` (must query `GET /api/v1/admin/orders?customerId={id}`). | **[Verified] Mismatch** |
| **Promotions** | Expects raw `Promotion[]`, `PATCH /{id}/toggle`, fields `startDate`/`endDate`/`usageLimit`/`description` | `GET /api/v1/admin/promotions` returns `PaginationResponse<PromotionResponse[]>` (`startsAt`, `expiresAt`, `maxUsage`, `maxUsagePerUser`, `timesUsed`; no `description`/`createdAt`). Toggle is `PATCH /api/v1/admin/promotions/{id}/status?isActive=...` (`204`). `DELETE` returns `409` if `timesUsed > 0`. | **[Verified] Mismatch** |
| **Reviews** | Expects raw `ProductReview[]`, `?status=PENDING\|APPROVED\|FLAGGED`, `PATCH /admin/reviews/{id}/status` | `GET /api/v1/admin/reviews?productId=&userId=&minRating=&maxRating=` returns `PaginationResponse<ReviewResponse[]>` (`reviewerName`, no `status` field). Only `DELETE /api/v1/admin/reviews/{reviewId}` (`204`) exists. | **[Verified] Mismatch & Partial Unsupported** |
| **Settings** | `GET/PUT /admin/settings/profile` (`contactEmail`, `timezone`, `address`, `deliveryRadiusKm`) + `/api-keys*` + `/webhooks*` | `GET/PUT /api/v1/admin/settings` (`storeName`, `supportEmail`, `supportPhone`, `currency`, `exchangeRateKhr >= 1.00`, `vatNumber?`, `autoAssignCouriers`, payment toggles) + `PATCH /api/v1/admin/settings/payment-methods`. No `timezone`/`address`/`deliveryRadiusKm`. | **[Verified] Mismatch & Partial Unsupported** |

---

## 4. External Prerequisites (Backend-Owner Action Required)

None of the items below will be modified by frontend work; they are external operational prerequisites:

1. **CORS Allowed Origins** — `[Verified]` Missing / `[Blocked]` for live browser testing
   - Backend default `app.cors.allowed-origins` (`http://localhost:5173,http://localhost:3000,http://localhost:9000`) does **not** include Angular's local dev origin `http://localhost:4200`.
   - **Action needed**: Backend owner must include `http://localhost:4200` in `APP_CORS_ALLOWED_ORIGINS` for local integration testing and the deployed Admin Portal HTTPS origin(s) for staging/production.
   - **Policy**: No frontend dev-proxy workaround will be implemented or claimed as a production CORS solution.
2. **Backend Security Mode (`supabase-jwt`)** — `[Verified]` Required / `[Blocked]` for live auth
   - Backend defaults to `app.security.mode=dev-basic` (`application.properties`, `application-local.properties`). In `dev-basic` mode, Spring Security uses HTTP Basic Auth with username `"admin"` (not a UUID), causing `CurrentUserService.getUserId()` to throw `401` on admin mutations (orders, users, refunds, `/users/me`).
   - **Action needed**: Backend must run with `APP_SECURITY_MODE=supabase-jwt` (or `--spring.profiles.active=supabase`) configured with valid `SUPABASE_PROJECT_REF` / `SUPABASE_JWKS_URI` / `SUPABASE_ISSUER_URI` (`ES256`).
3. **Admin Account Provisioning** — `[Unverified]` Runtime state / `[Blocked]` for live login
   - Supabase Auth must have an admin user, and `public.users` must contain a row with the matching Supabase Auth UUID, `role = 'ROLE_ADMIN'`, and `is_active = TRUE` (first-login auto-provisioning always creates `ROLE_CUSTOMER`).
4. **Frontend Public Supabase Config Values** — `[Unverified]` External values needed
   - Valid `supabaseUrl` and **public** `supabaseAnonKey` (never a Service Role Key) for the target Supabase project must be supplied for local/staging/production environments.
5. **Backend Supabase Storage Credentials (`catalog-media`)** — `[Unverified]` Runtime state / `[Blocked]` for live product image uploads
   - Backend `SupabaseStorageService` requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (bound in `application-supabase.properties`) and bucket `catalog-media` provisioned. If unset, `POST /api/v1/admin/products` (with images) and `POST /api/v1/admin/products/{id}/images` return `503 STORAGE_ERROR`.
6. **Bakong KHQR Open API Token (`BAKONG_API_TOKEN`)** — `[Unverified]` Runtime state
   - Required on backend for live `POST /api/v1/admin/payments/{orderId}/reconcile`; if blank, backend returns `503 PAYMENT_PROVIDER_ERROR`.

---

## 5. Unsupported Functionality and Limitations

Confirmed **`[Unsupported]`** (verified absent in `backend/src/main/java`):

1. **Couriers Management (`CouriersPage`, `CouriersApi`)**: `modules/delivery` contains only `package-info.java`. No `/api/v1/admin/couriers` endpoints exist (`courier_profiles` table exists in SQL only).
   - *Frontend solution*: Gate behind independent feature flag (`featureFlags.couriersEnabled = false`), hide from navigation/command palette, and render a deferred/unavailable notice if accessed directly.
2. **Live Dispatch Map & Courier Assignment (`DispatchMapPage`, `FleetRealtimeService`, `OrderActionsComponent` courier picker)**: No `/courier-suggestions`, no `/assign-courier`, and no backend/courier GPS broadcast to `fleet:telemetry` (`delivery_tracking_logs` table exists in SQL only; Supabase Realtime RLS only defines `tracking:order:<id>`).
   - *Frontend solution*: Gate behind independent feature flag (`featureFlags.dispatchMapEnabled = false`). Disable `FleetRealtimeService` mock telemetry fallback in live mode so fake Phnom Penh couriers never appear as real fleet data. In `OrderActionsComponent`, `READY_FOR_PICKUP -> DISPATCHED` calls `POST /api/v1/admin/orders/{id}/dispatch` directly without courier assignment.
3. **Developer API Keys (`SettingsPage` Tab 2)**: No Java controller/service (`api_keys` table exists in SQL only; `secret_hash` also makes `/reveal` cryptographically impossible once implemented).
   - *Frontend solution*: Gate behind `featureFlags.apiKeysEnabled = false` (hide tab or show clear unavailable notice; never issue 404 requests).
4. **Webhooks Management (`SettingsPage` Tab 3)**: No Java controller/service (`webhook_subscriptions` table exists in SQL only).
   - *Frontend solution*: Gate behind `featureFlags.webhooksEnabled = false`.
5. **Review Approval / Flagging Moderation (`ReviewsPage` status tabs & `PATCH /status`)**: `product_reviews` table has no `status` column; reviews are immediately public and only `DELETE /api/v1/admin/reviews/{reviewId}` is supported.
   - *Frontend solution*: Replace `PENDING`/`APPROVED`/`FLAGGED` tabs with backend-supported rating filters (`minRating`/`maxRating`) and replace Approve/Flag with confirmed permanent `Delete Review`.
6. **Global Inventory / Variants Listing (`InventoryPage`)**: No backend endpoint lists all variants across all products, and `GET /api/v1/admin/products` omits `variants`.
   - *Frontend solution*: Paginate products server-side (`GET /api/v1/admin/products`) and hydrate visible-page variants via `GET /api/v1/admin/products/{id}` with bounded concurrency, per-product caching, and `AbortSignal` stale-request protection; clearly label page-scoped totals vs global `lowStockVariantCount` from `/admin/dashboard/summary`.
7. **Customer Lifetime Spend & All-Time Order Counts in Users List (`CustomersPage`)**: `GET /api/v1/admin/users` returns `ordersCount: null` and no `lifetimeSpend`.
   - *Frontend solution*: Display verified `UserResponse` fields (`fullName`, `email`, `phoneNumber`, `tier`, `role`, `active`, `createdAt`) in the list table and load recent orders per customer on drawer open via `GET /api/v1/admin/orders?customerId={id}`.
8. **Dashboard Period-over-Period `%` Deltas & Active Couriers Count**: Absent from `AdminCommerceSummaryResponse`.
   - *Frontend solution*: Omit `%` trend pills when not provided by backend; replace "Active Fleet" KPI card with an existing backend metric (`Total Users` or `Pending Refunds`).

---

## 6. Global Implementation Rules

All implementation phases (Phases 1–11) must strictly obey these rules:

1. **Preserve Existing Architecture & Design System**: Keep Angular 21 Signals, `OnPush`, standalone components, TanStack Query, TanStack Table, Tailwind CSS v4, and existing layout/visual identity.
2. **Avoid Unrelated UI Redesigns & Refactoring**: Only adjust UI where required to match backend DTOs, validation constraints, pagination, or unsupported-feature gating.
3. **No Dependency Upgrades or Additions**: Do not upgrade Angular or add npm packages unless a verified technical requirement makes it unavoidable (and only after explicit approval).
4. **Zero Private Credentials in Frontend**: Never place a Supabase Service Role Key, DB password, or Bakong token in Angular environment files or client code. Only public `supabaseUrl`, public `supabaseAnonKey`, and public `apiBaseUrl` belong in frontend config.
5. **No Silent Mock Fallback on Live Failures**: When `environment.useMockData === false`, an API error must surface as an explicit error state/toast—never silently fall back to `INITIAL_MOCK_*` data or simulated telemetry.
6. **Never Invent Backend Contracts**: Only send verified query params/fields and render verified response properties.
7. **Prevent Duplicate Submissions & Maintain Cache Consistency**: Disable submit/action buttons while mutations are `isPending()`, and invalidate all affected TanStack Query keys (`['admin', ...]`) on mutation success.
8. **Map Backend Validation Errors to Form Fields**: When backend returns `400 VALIDATION_ERROR` with `ErrorResponse.details` (`Record<string, string>`), surface field-level messages directly on matching Angular `FormControl`s in addition to banner/toast feedback.
9. **Separate Summary vs Detail DTOs**: Where backend returns distinct list vs detail shapes (Orders: `OrderSummaryResponse` vs `OrderDetailResponse`; Products: list without `variants` vs detail with `variants`; Payments: summary vs detail), define distinct TypeScript interfaces so the compiler prevents accessing detail-only fields on list rows.
10. **Write & Run Tests in Every Implementation Phase**: Add or update Vitest unit tests (`*.spec.ts`) in the same phase as every code change—never defer all testing to Phase 11.
11. **Strict Phase Approval Gate**: Do not start any phase (or Phase 9 sub-phase) without explicit user approval after reporting the prior phase's changes and test results.

---

## 7. Complete Revised 12-Phase Roadmap

### Phase Order Overview
| Phase | Title | Depends On | Code Changes | Approval Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | Integration Contract & Environment Verification | None | **None (Verification Only)** | Required before Phase 1 |
| **Phase 1** | Frontend API Foundation | Phase 0 | `src/app/core/http/*`, `models/pagination.ts` | Required before Phase 2 |
| **Phase 2** | Authentication & Authorization | Phase 1 | `src/app/core/auth/*`, `layout/admin-sidebar` | Required before Phase 3 |
| **Phase 3** | Dashboard & Analytics | Phase 2 | `api/analytics`, `models/analytics`, `features/dashboard/*` | Required before Phase 4 |
| **Phase 4** | Categories & Taxonomy | Phase 2 | `api/taxonomy`, `models/taxonomy`, `features/categories/*` | Required before Phase 5 |
| **Phase 5** | Product Catalog | Phases 4, 1 | `api/catalog`, `models/product`, `features/products/*`, `shared/image-upload` | Required before Phase 6 |
| **Phase 6** | Inventory Management | Phase 5 | `features/inventory/*` | Required before Phase 7 |
| **Phase 7** | Orders & Payment Operations | Phase 2 | `api/orders`, `models/order`, `features/orders/*` | Required before Phase 8 |
| **Phase 8** | Customers, Promotions, Reviews & Settings | Phase 7 (for Customer→Order drill-down) | `api/{customers,promotions,reviews,settings}`, `features/*` | Required before Phase 9/10 |
| **Phase 9** | Additional Existing Backend Features *(Optional, Sub-Phases 9A–9E)* | Phase 8 | Independent per sub-phase | Individual approval per sub-phase |
| **Phase 10** | Unsupported Features & UI Cleanup | Phases 3–8 | `core/config/feature-flags.ts`, `layout/*`, `features/{couriers,dispatch,settings}` | Required before Phase 11 |
| **Phase 11** | Final Regression & Production Readiness | Phases 1–10 | Test specs, server-side table pagination, stabilization fixes | Final sign-off |

---

### Phase 0 — Integration Contract & Environment Verification

> **Strict Rule**: **Zero source-code modifications.** Phase 0 is a read-only verification and sign-off gate before any frontend code is written.

#### A. Objective
Confirm that the existing frontend builds and passes baseline tests, verify the live backend runtime prerequisites (CORS, Supabase JWT mode, admin user provisioning, storage configuration, OpenAPI schema), and formally sign off on all API mismatches and unsupported features before Phase 1 begins.

#### B. Detailed Tasks
1. **Verify Frontend Baseline Build & Test Health** — `[Unverified]` until executed in Phase 0
   - Run `npm test` and `npm run build` in `ecommerce-MA-admin-portal` (read-only verification, zero file edits) and record baseline pass/fail counts and bundle sizes.
2. **Audit Environment Configuration & Secret Hygiene** — `[Verified]` placeholders currently present
   - Inspect `src/environments/environment.ts` and `src/environments/environment.development.ts`; confirm no private credentials (Service Role Key, DB password, Bakong token) exist anywhere in the Angular workspace.
   - Confirm the target local and production `apiBaseUrl`, `supabaseUrl`, and public `supabaseAnonKey` values that will be used for live testing.
3. **Verify Live Backend Connectivity & OpenAPI Contract** — `[Unverified]` / `[Blocked]` on running backend
   - Confirm `GET {apiBaseUrl_host}/actuator/health` returns `200 OK`.
   - Cross-check live `GET {apiBaseUrl_host}/v3/api-docs` against the verified endpoints in Section 3 to confirm no deployment drift from source code.
4. **Verify CORS Configuration (Backend-Owner Responsibility)** — `[Blocked]` until backend owner adds `http://localhost:4200`
   - Confirm preflight `OPTIONS` from origin `http://localhost:4200` to `/api/v1/users/me` returns `Access-Control-Allow-Origin: http://localhost:4200` and allows `Authorization, Content-Type, Accept, X-Request-ID, Idempotency-Key`.
   - Document required production frontend origin(s) for backend owner to whitelist prior to Phase 11 Stage 3.
5. **Verify Supabase JWT Mode & `/api/v1/users/me` Auth Contract** — `[Blocked]` on `supabase-jwt` mode & seeded admin
   - Confirm backend is running with `APP_SECURITY_MODE=supabase-jwt` (`ES256` JWKS) rather than `dev-basic`.
   - Confirm an admin test account can sign in via Supabase Auth and that `GET /api/v1/users/me` with its Bearer token returns `200 OK` with `SuccessResponse<UserResponse>` where `role: "ROLE_ADMIN"` and `active: true`.
   - Confirm a non-admin (`ROLE_CUSTOMER`) Bearer token receives `200 OK` on `/api/v1/users/me` (`role: "ROLE_CUSTOMER"`) and `403 ACCESS_DENIED` on `GET /api/v1/admin/dashboard/summary`.
6. **Verify Product Image Upload Prerequisites** — `[Unverified]` / `[Blocked]` on backend storage keys
   - Confirm with backend owner whether `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and bucket `catalog-media` are active in the target backend environment (if not, note that Phase 5 image upload testing will be blocked on `503 STORAGE_ERROR`).
7. **Review & Sign Off on Mismatches & Unsupported Features**
   - Confirm acceptance of frontend-only workarounds for: Taxonomy N+1 cached tree composition (Phase 4), Inventory paginated detail hydration with page-scoped totals (Phase 6), COD refund guardrails (Phase 7), Review deletion without status moderation (Phase 8), and feature-flagging Couriers, Dispatch Map, API Keys, and Webhooks (Phase 10).

#### C. Dependencies & Risks
- **Dependencies**: Running Spring Boot backend + Supabase Auth project + backend owner CORS configuration.
- **Risks**: Starting Phase 1–2 without confirming `supabase-jwt` mode and CORS causes misleading network/401 failures during testing.

#### D. Testing & Verification Requirements
- Baseline `npm test` output recorded.
- Baseline `npm run build` output recorded.
- Live runtime probe results for `/actuator/health`, CORS preflight (`http://localhost:4200`), and `GET /api/v1/users/me` recorded as **Verified** or **Blocked**.

#### E. Acceptance Criteria (Strict Gate)
- [ ] Zero source files modified in either frontend or backend repository.
- [ ] Frontend baseline build and Vitest suite status documented.
- [ ] External prerequisites (CORS, `supabase-jwt`, admin account, storage credentials) verified or explicitly documented as **Blocked** with owner action items.
- [ ] User explicitly approves Phase 0 completion and authorizes Phase 1.

---

### Phase 1 — Frontend API Foundation *(Detailed Implementation Proposal — Do Not Implement Yet)*

#### A. Objective
Build a clean, centralized, unit-tested HTTP foundation in `src/app/core/http/` that separates interceptor responsibilities, handles explicit backend envelopes (`SuccessResponse<T>`, `PaginationResponse<T[]>`, `204 No Content`), normalizes pagination and API errors (including field-level validation errors), and preserves mock mode cleanly without ever falling back to mock data when a live request fails.

#### B. Proposed Architecture & Responsibility Separation

```text
Component / Page (TanStack Query)
       │
       ▼
Feature API Service (e.g. CatalogApi, OrdersApi)
  • Calls HttpClient with endpoint URLs & buildHttpParams()
  • Applies explicit adapter: expectSuccessPayload() / expectPaginatedPayload() / expectNoContent()
  • Maps backend DTOs → domain Summary / Detail models
       │
       ▼
HTTP Interceptor Chain (strictly ordered in app.config.ts):
  1. authInterceptor
       • Reads access token from lightweight AuthTokenProvider (NO HttpClient dependency → zero circular DI!)
       • Attaches `Authorization: Bearer <token>` and `X-Request-ID` ONLY when `req.url.startsWith(environment.apiBaseUrl)`
  2. errorInterceptor
       • Handles `401` (delegates to session-expired callback → clears session/profile/cache, navigates `/login` once)
       • Handles `403` (navigates `/unauthorized` for portal access denial; preserves endpoint-level error details)
       • Normalizes ALL HTTP errors via `normalizeApiError()` into typed `ApiError`
       • NEVER swallows errors or returns fallback mock data
  3. mockInterceptor
       • Active ONLY when `environment.useMockData === true`
       • Immediately passes through `next(req)` when `environment.useMockData === false`
       • NEVER invoked as an error fallback
```

#### C. Proposed Files & Concrete Tasks
1. **Create Backend Envelope, Pagination & Error Models (`src/app/core/http/api-response.model.ts` — NEW)**
   - Define exact backend shapes (`[Verified]`):
     - `BackendSuccessResponse<T>`: `{ statusCode: number; message: string; timestamp: string; payload?: T }`
     - `BackendPaginationResponse<T>`: `{ statusCode: number; message: string; page: number; size: number; totalElements: number; totalPages: number; first: boolean; last: boolean; empty: boolean; hasNext: boolean; hasPrevious: boolean; timestamp: string; payload: T[] }`
     - `BackendErrorResponse`: `{ statusCode: number; message: string; error: string; details?: Record<string, string>; timestamp: string; path: string }`
     - `ApiError` (extends `Error` or structured class with `readonly isApiError = true`): `status: number`, `code: string`, `message: string`, `fieldErrors: Record<string, string>`, `path?: string`, `requestId?: string`, `retryAfterSeconds?: number`, `isNetworkOrCorsError: boolean`.
     - `PageQueryParams`: `{ page?: number; size?: number; sort?: string | string[] }`.
   - Keep `PagedResponse<T>` in `src/app/models/pagination.ts` backwards-compatible (`content`, `totalElements`, `totalPages`, `size`, `number`, plus optional `first?`, `last?`, `empty?`, `hasNext?`, `hasPrevious?`).

2. **Create Strict Envelope Type Guards & Adapter Layer (`src/app/core/http/api-adapter.ts` — NEW + `.spec.ts`)**
   - **Strict type guards (NOT duck-typing solely on `'payload' in res`)**:
     - `isBackendPaginationResponse<T>(val)`: checks non-null object AND `typeof statusCode === 'number'` AND `typeof message === 'string'` AND `typeof timestamp === 'string'` AND `typeof page === 'number'` AND `typeof size === 'number'` AND `typeof totalElements === 'number'` AND `typeof totalPages === 'number'` AND `Array.isArray(payload)`.
     - `isBackendSuccessResponse<T>(val)`: checks non-null object AND `typeof statusCode === 'number'` AND `typeof message === 'string'` AND `typeof timestamp === 'string'` AND `!('totalElements' in val)` AND `('payload' in val || statusCode === 200 || statusCode === 201)`.
   - **Explicit mode-aware unwrappers**:
     - `unwrapSuccessResponse<T>(res: BackendSuccessResponse<T> | T, options?: { allowMockPassthrough?: boolean }): T`:
       - When `isBackendSuccessResponse<T>(res)` is true → returns `res.payload as T` (throws explicit `ApiContractError` if `payload` is unexpectedly `undefined` when a body is required).
       - When `environment.useMockData === true` (and passthrough allowed) → returns raw mock `res as T`.
       - When `environment.useMockData === false` and response is NOT a valid `BackendSuccessResponse` → throws an explicit `ApiError` (`code: 'INVALID_RESPONSE_CONTRACT'`) instead of silently returning malformed data.
     - `unwrapOptionalSuccessResponse<T>(res: BackendSuccessResponse<T> | null | undefined): T | null`: safely handles `204 No Content` (`null`/`undefined`) without throwing.
     - `normalizePaginationResponse<T, R = T>(res: BackendPaginationResponse<T> | PagedResponse<T>, mapper?: (item: T) => R): PagedResponse<R>`:
       - When `isBackendPaginationResponse<T>(res)` → maps `content = mapper ? res.payload.map(mapper) : res.payload`, `number = Math.max(0, res.page - 1)` (1-based → 0-based!), `size = res.size`, `totalElements = res.totalElements`, `totalPages = res.totalPages`, `first`, `last`, `empty`, `hasNext`, `hasPrevious`.
       - When `environment.useMockData === true` and `res` matches `PagedResponse<T>` → maps `content` cleanly.
       - When `environment.useMockData === false` and shape is invalid → throws `INVALID_RESPONSE_CONTRACT`.
     - `buildHttpParams(params: Record<string, unknown>): HttpParams`: omits `null`, `undefined`, `''`, `'ALL'`; preserves `0` and `false`; appends array values (e.g., `sizes`, multi-sort) using repeated params.
     - `normalizeApiError(err: unknown): ApiError`: parses `HttpErrorResponse` (`status === 0` → `isNetworkOrCorsError: true` with diagnostic message; `BackendErrorResponse` → extracts `error`, `message`, `details`, `path`; reads `X-Request-ID` & `Retry-After` headers).
     - `applyFieldErrorsToForm(form: FormGroup, error: ApiError)`: reusable utility to bind `error.fieldErrors` directly onto matching Angular `FormControl`s (`setErrors({ server: msg })`) for Phases 4–9.

3. **Introduce Lightweight `AuthTokenProvider` (`src/app/core/auth/auth-token.provider.ts` — NEW)**
   - Holds ONLY the current access token getter (reading from an in-memory signal + `supabase.auth.getSession()`) with **zero `HttpClient` dependency**.
   - Prepared here so `authInterceptor` depends on `AuthTokenProvider`, eliminating any circular DI (`NG0200`) when `AuthService` calls `GET /api/v1/users/me` in Phase 2.

4. **Refine `authInterceptor` (`src/app/core/http/auth.interceptor.ts` + `.spec.ts` — MODIFY)**
   - Attach `Authorization: Bearer <token>` (if token exists) and `X-Request-ID` (`crypto.randomUUID()` with safe fallback) strictly for requests starting with `environment.apiBaseUrl`.
   - Never attach token or `X-Request-ID` to third-party URLs (Mapbox, CDNs).

5. **Refine `errorInterceptor` (`src/app/core/http/error.interceptor.ts` + `.spec.ts` — MODIFY)**
   - Normalize every `HttpErrorResponse` via `normalizeApiError(err)` before re-throwing.
   - Guard `401` sign-out/redirect against duplicate concurrent redirects (if already navigating to or on `/login`).
   - Guard `403` redirect to `/unauthorized` cleanly (avoiding redirect loops if already on `/unauthorized`).
   - Ensure `errorInterceptor` never catches-and-replaces errors with mock data.

6. **Add Environment Config Validator (`src/environments/environment.model.ts` & `environment.validator.ts` — NEW + `.spec.ts`)**
   - Strictly type `environment.ts` and `environment.development.ts` with `AppEnvironment`.
   - Validate at startup (warning clearly in console / diagnostics) if `useMockData === false` with placeholder `supabaseUrl`, `supabaseAnonKey`, or `apiBaseUrl`, and assert no suspicious private key patterns are present.

#### D. Dependencies & Risks
- **Dependencies**: Phase 0 approved.
- **Risks**: Existing unit tests in `src/app/api/*.spec.ts` currently mock raw unwrapped responses under `useMockData: true` (dev environment). Keeping explicit `useMockData` passthrough in adapters ensures zero regression to existing tests during Phase 1 while strict live-mode contract checks activate whenever `useMockData === false`.

#### E. Testing & Verification Requirements
- New `api-adapter.spec.ts`:
  - Rejects plain object `{ payload: 'x' }` (missing `statusCode`/`message`/`timestamp`) in live mode (`useMockData: false`) — proves we do NOT unwrap based solely on a `payload` key.
  - Verifies `unwrapSuccessResponse`, `unwrapOptionalSuccessResponse` (`204`/`null`), `normalizePaginationResponse` (1-based `page: 1` → 0-based `number: 0`), `buildHttpParams`, `normalizeApiError` (`400` with `details`, `409`, `413`, `429`, `503` + `Retry-After`, `status === 0`), and `applyFieldErrorsToForm`.
- Updated `auth.interceptor.spec.ts` & `error.interceptor.spec.ts`: verify token + `X-Request-ID`, host isolation, `401`/`403` de-duplication, and normalized `ApiError`.
- Full `npm test` and `npm run build` pass.

#### F. Acceptance Criteria & Approval Gate
- [ ] `api-response.model.ts`, `api-adapter.ts`, `auth-token.provider.ts`, and environment typing/validator exist with comprehensive unit tests.
- [ ] `authInterceptor`, `errorInterceptor`, and `mockInterceptor` have cleanly separated responsibilities.
- [ ] All existing + new Vitest specs pass; `npm run build` succeeds.
- [ ] User confirms Phase 1 results and approves Phase 2.

---

### Phase 2 — Authentication & Authorization

#### A. Objective
Make Spring Boot `GET /api/v1/users/me` the single source of truth for admin role (`ROLE_ADMIN`) and account status (`active`), fix null-session and account-switching state leaks, deduplicate concurrent profile fetches, and prevent circular DI with interceptors.

#### B. Verified Backend Contract
- `GET /api/v1/users/me` — `[Verified]` (`UserProfileController.java`), requires authenticated Bearer JWT (`supabase-jwt` mode). Returns `SuccessResponse<UserResponse>` (`id`, `email`, `fullName`, `phoneNumber`, `avatarUrl`, `tier`, `role`, `active`, `ordersCount`, `wishlistCount`, `addressesCount`, `createdAt`, `updatedAt`). Inactive accounts are rejected (`401` via `DisabledException`).
- `/api/v1/admin/**` requires `ROLE_ADMIN` (`[Verified]` in `SecurityConfig.java`).

#### C. Tasks
1. **Create `src/app/models/user.ts`** defining `UserRole` (`'ROLE_ADMIN' | 'ROLE_STAFF' | 'ROLE_COURIER' | 'ROLE_CUSTOMER'`) and `UserProfile` matching `UserResponse`.
2. **Refactor `AuthService` (`src/app/core/auth/auth.service.ts`)**:
   - Use `AuthTokenProvider` (Phase 1) so `authInterceptor` has zero circular DI with `AuthService`.
   - Fix `onAuthStateChange` (`[Verified]` bug at `auth.service.ts:31-35`): always handle `session === null` (`SIGNED_OUT` / failed refresh) by clearing `_session`, `_profile`, token store, and calling `queryClient.clear()`.
   - Handle **account switching**: if incoming `session.user.id !== previousUserId`, immediately clear `_profile` and `queryClient.clear()` before fetching `/api/v1/users/me` for the new user.
   - Implement **deduplicated** `loadBackendProfile(force = false)` sharing one in-flight `Promise<UserProfile | null>` so `adminGuard`, `LoginPage`, and `onAuthStateChange` never fire duplicate requests or overwrite newer state with stale responses (sequence/userId guard).
   - Compute `isAdmin` strictly from `profile()?.role === 'ROLE_ADMIN' && profile()?.active === true` (not `app_metadata.role`). Preserve mock demo profile ONLY when `environment.useMockData === true`.
3. **Update `adminGuard` (`src/app/core/auth/admin.guard.ts`) & `LoginPage` (`src/app/core/auth/login.page.ts`)**:
   - `adminGuard` awaits `auth.ready`, ensures `loadBackendProfile()` resolved for the active session, routes unauthenticated to `/login`, non-admin/inactive to `/unauthorized`, and surfaces clear error state if `/users/me` fails due to network/CORS (`status === 0`) rather than silently treating backend downtime as unauthorized.
   - Remove hardcoded demo email/password defaults from `LoginPage` when `environment.useMockData === false` (`[Verified]` at `login.page.ts:88-91`). Prevent double-submit while `loading()` is true.
4. **Update `AdminSidebarComponent` (`src/app/layout/admin-sidebar.component.ts`)**: Replace hardcoded `"Bun Sengtri"` / `"Lead Store Admin"` with `auth.profile()?.fullName || auth.profile()?.email`.

#### D. Dependencies, Risks & Testing
- **Dependencies**: Phase 1 + External Prerequisites #1 (CORS), #2 (`supabase-jwt`), #3 (seeded `ROLE_ADMIN`).
- **Risks**: Token refresh race if Supabase rotates token while `/users/me` is in flight; mitigated by reading fresh token in `AuthTokenProvider` and keying profile state by `userId`.
- **Testing**: Unit tests for null session clear, account switch cache wipe, concurrent `loadBackendProfile()` deduplication (1 HTTP call for 3 callers), `ROLE_ADMIN` vs `ROLE_CUSTOMER`/`ROLE_STAFF`/inactive `adminGuard` behavior, and zero circular DI. Live test with real `ROLE_ADMIN` and `ROLE_CUSTOMER` Supabase accounts.

#### E. Acceptance Criteria & Approval Gate
- [ ] Backend `/api/v1/users/me` drives `isAdmin`; `app_metadata.role` is no longer relied upon.
- [ ] Logout, session expiry, and account switch clear session, profile, and TanStack Query cache.
- [ ] Zero duplicate `/users/me` calls on startup/login; zero circular DI errors.
- [ ] All auth/guard/sidebar specs pass. User approval required before Phase 3.

---

### Phase 3 — Dashboard & Analytics

#### A. Objective
Integrate `DashboardPage`, `RevenueChartComponent`, and `RecentOrdersComponent` with real backend dashboard and orders endpoints, ensuring every displayed metric accurately represents backend data.

#### B. Verified Backend Contracts
- `GET /api/v1/admin/dashboard/summary?lowStockThreshold=5` (`[Verified]`, `ROLE_ADMIN`) → `SuccessResponse<AdminCommerceSummaryResponse>` (`totalOrders`, `paymentPendingOrders`, `paidOrders`, `cancelledOrders`, `refundedOrders`, `grossPaidRevenue`, `completedRefundAmount`, `pendingRefundRequests`, `approvedRefundRequests`, `lowStockVariantCount`, `lowStockThreshold`, `totalUsers`).
- `GET /api/v1/admin/dashboard/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD&timezone=Asia/Phnom_Penh` (`[Verified]`, `ROLE_ADMIN`; max span 366 days) → `SuccessResponse<AdminSalesAnalyticsResponse>` (`from`, `to`, `timezone`, `grossSales`, `completedRefundAmount`, `netSales`, `totalOrders`, `paidOrders`, `cancelledOrders`, `refundedOrders`, `averageOrderValue`, `orderStatusCounts`, `dailySales: [{ date, paidOrderCount, grossSales }]`).
- `GET /api/v1/admin/orders?page=0&size=5&sort=createdAt,desc` (`[Verified]`, `ROLE_ADMIN`) → `PaginationResponse<OrderSummaryResponse[]>`.

#### C. Tasks
1. Update `src/app/models/analytics.ts` and `src/app/api/analytics.api.ts` to call `/admin/dashboard/summary` and `/admin/dashboard/analytics` (translating `'7d'|'30d'|'90d'` to `from`/`to` dates in `Asia/Phnom_Penh`), using Phase 1 `unwrapSuccessResponse` and `buildHttpParams`. Zero-fill sparse `dailySales` dates client-side for continuous chart axes.
2. Update `DashboardPage` (`src/app/features/dashboard/dashboard.page.ts`): map 4 KPI cards strictly to real fields (`grossPaidRevenue`, `totalOrders`, `totalUsers` or `pendingRefundRequests`, `lowStockVariantCount`); remove all hardcoded subtexts/badges (`"91.8%"`, `"28 packaging"`, `"92% Busy"`, `"24.5 min"`, `"3 items"`); wire `refreshAll()` to invalidate summary, analytics, and recent orders queries.
3. Update `RevenueChartComponent` (`src/app/features/dashboard/revenue-chart.component.ts`): remove synthetic `0.42x` `"Leather Goods"` series (`[Verified]` at line 163), display backend `grossSales`, `netSales`, `paidOrders`, `averageOrderValue`, and proper empty/error states.
4. Update `RecentOrdersComponent` (`src/app/features/dashboard/recent-orders.component.ts`): render real `OrderSummary` fields (`orderId`, `orderNumber`, `status`, `itemCount`, `paymentMethod`, `totalAmount`, `createdAt`) without `customerName`/`deliveryAddress`; link row action to `/orders?orderId=...`.

#### D. Dependencies, Risks & Testing
- **Dependencies**: Phase 2.
- **Risks**: Sparse `dailySales` dates when store has days with zero orders; COD revenue only counted upon `DELIVERED` (document in tooltip/caption).
- **Testing**: Updated `analytics.api.spec.ts`, `dashboard.page.spec.ts`, `revenue-chart.component.spec.ts`, `recent-orders.component.spec.ts` covering loading, empty, error, and range switching (`7d`/`30d`/`90d`).

#### E. Acceptance Criteria & Approval Gate
- [ ] Zero fabricated/hardcoded metrics or synthetic chart lines remain on `/dashboard`.
- [ ] All dashboard unit tests pass and live verification succeeds. User approval required before Phase 4.

---

### Phase 4 — Categories & Taxonomy

#### A. Objective
Connect `TaxonomyApi` and `CategoriesPage` exclusively to verified backend taxonomy endpoints without assuming a backend tree endpoint exists.

#### B. Verified Backend Contracts
- **Reads (`PublicTaxonomyController`, `permitAll`)**:
  - `GET /api/v1/catalog/departments` → `SuccessResponse<DepartmentResponse[]>` (`categories` omitted)
  - `GET /api/v1/catalog/departments/{departmentId}/categories` → `SuccessResponse<CategoryResponse[]>` (`subcategories` omitted, `departmentId` omitted)
  - `GET /api/v1/catalog/categories/{categoryId}` → `SuccessResponse<CategoryResponse>` (with `subcategories[]`)
  - `GET /api/v1/catalog/categories/{categoryId}/subcategories` → `SuccessResponse<SubcategoryResponse[]>` (`categoryId` omitted)
- **Writes (`AdminCatalogController`, `ROLE_ADMIN`)**:
  - Departments: `POST /api/v1/admin/departments`, `PUT /api/v1/admin/departments/{id}`, `DELETE /api/v1/admin/departments/{id}` (`409` if non-empty), `PATCH /api/v1/admin/departments/reorder` (`{ orderedIds }`)
  - Categories: `POST /api/v1/admin/categories` (`{ departmentId, name, slug?, imageUrl?, iconUrl? }`), `PUT /api/v1/admin/categories/{id}`, `DELETE /api/v1/admin/categories/{id}` (`409` if non-empty), `PATCH /api/v1/admin/categories/reorder/{departmentId}`
  - Subcategories: `POST /api/v1/admin/subcategories` (`{ categoryId, name, slug?, iconUrl? }`), `PUT /api/v1/admin/subcategories/{id}`, `DELETE /api/v1/admin/subcategories/{id}` (`409` if products reference it)

#### C. Tasks
1. Update `src/app/models/taxonomy.ts` with verified request/response DTOs (`DepartmentRequest`, `CategoryRequest`, `SubcategoryRequest`, `ReorderRequest`).
2. Refactor `TaxonomyApi` (`src/app/api/taxonomy.api.ts`):
   - Compose the 3-tier tree client-side using verified endpoints: `GET /catalog/departments` → bounded parallel `GET /catalog/departments/{id}/categories` → bounded parallel `GET /catalog/categories/{id}/subcategories` (attaching known parent `departmentId` and `categoryId` during assembly), supporting `AbortSignal` cancellation and cached via TanStack Query.
   - Wire `createCategory`, `updateCategory`, `deleteCategory`, `createSubcategory`, `updateSubcategory`, `deleteSubcategory`, and department CRUD/reorder to `/api/v1/admin/*`.
3. Update `CategoriesPage` (`src/app/features/categories/categories.page.ts`): remove `?? INITIAL_MOCK_TAXONOMY` fallback (`[Verified]` at line 352), remove fabricated `itemCount` and unused `newCatDesc`, handle loading/empty/error states, map validation errors to form fields, add edit/delete with `ConfirmDialogService` (`409` conflict toast), and link `"View Items"` to `/products?categoryId={cat.id}`.

#### D. Dependencies, Risks & Testing
- **Dependencies**: Phase 2.
- **Risks**: N+1 tree assembly scales with number of departments/categories; mitigated by bounded concurrency + TanStack Query caching (`staleTime: 5 min`) + cache invalidation only on taxonomy mutations.
- **Testing**: `taxonomy.api.spec.ts` (tree assembly + parent ID stitching + CRUD payloads + `409` error handling) and `categories.page.spec.ts`.

#### E. Acceptance Criteria & Approval Gate
- [ ] `CategoriesPage` works solely against verified backend endpoints with zero mock fallback.
- [ ] `TaxonomyApi.getTree()` reliably feeds Phase 5 cascading selectors. User approval required before Phase 5.

---

### Phase 5 — Product Catalog

#### A. Objective
Connect product listing, detail drawer, product creation (multipart with images), product editing (core fields + variant/image sub-endpoints), soft-deletion, and status toggle to actual backend contracts without inventing missing list-level variant data.

#### B. Verified Backend Contracts (`AdminProductController`, `ROLE_ADMIN`)
- `GET /api/v1/admin/products` — Query: `searchTerm`, `departmentId`, `categoryId`, `subcategoryId`, `isNew`, `isFeatured`, `active`, `minPrice`, `maxPrice`, `sizes[]`, `page` (0-based), `size`, `sort` → `PaginationResponse<ProductResponse[]>` (**`variants` is omitted/null**, **`isActive` is absent**, `id: Integer`, `images: ProductImageResponse[]`).
- `GET /api/v1/admin/products/{id}` (`Integer`) → `SuccessResponse<ProductResponse>` (includes `variants[]`, `images[]`, `subcategory`).
- `POST /api/v1/admin/products` — **`multipart/form-data`** (`product`: JSON `ProductRequest`; `images`: 0..8 `MultipartFile`s JPEG/PNG/WebP `<=5MB`, total `<=45MB`) → `201 SuccessResponse<ProductResponse>`.
- `PUT /api/v1/admin/products/{id}` — JSON `ProductRequest` (**updates product & subcategory only; ignores `variants`**) → `200 SuccessResponse<ProductResponse>`.
- `PATCH /api/v1/admin/products/{id}/status?isActive=true|false` → `204`.
- `DELETE /api/v1/admin/products/{id}` (soft delete) → `204`.
- Images: `POST /api/v1/admin/products/{productId}/images` (`multipart/form-data`, part `images`), `DELETE /api/v1/admin/products/images/{imageId}`, `PATCH /api/v1/admin/products/{productId}/images/reorder` (`{ orderedIds }`).
- Variants: `POST /api/v1/admin/products/{productId}/variants`, `PUT /api/v1/admin/products/variants/{id}` (metadata/priceOverride only, no `stockQuantity`), `PATCH /api/v1/admin/products/variants/{variantId}/stock` (`{ quantity: delta }`, `204`), `DELETE /api/v1/admin/products/variants/{id}` (`204`).

#### C. Tasks
1. **Separate Summary vs Detail Product Models (`src/app/models/product.ts`)**: Define `ProductSummary` (list response without `variants`), `ProductDetail` (with `variants: ProductVariant[]`), `ProductImage` (`{ id, imageUrl, displayOrder }`), `ProductRequest`, `ProductVariantRequest`, `UpdateProductVariantRequest` (`id: number` for products, `string` UUID for variants/images).
2. **Refactor `CatalogApi` (`src/app/api/catalog.api.ts`)**:
   - Use verified filter params (`searchTerm`, `departmentId`, `categoryId`, `subcategoryId`, `active`, `isNew`, `isFeatured`, `minPrice`, `maxPrice`, `sizes`, `page`, `size`, `sort`).
   - Build `FormData` for `create(productReq, files)` (`product` JSON string + `images` files) and `addImages(productId, files)`.
   - Add `updateStatus`, `delete`, `removeImage`, `reorderImages`, `addVariant`, `updateVariant`, `removeVariant`, and `adjustVariantStock(variantId, delta)` (`PATCH /admin/products/variants/{id}/stock`, `{ quantity: delta }`, `204`).
3. **Refactor `ImageUploadComponent` (`src/app/shared/image-upload/image-upload.component.ts`)**:
   - Remove direct Supabase Storage upload to `product-images` (`[Verified]` at lines 173–204).
   - Validate JPEG/PNG/WebP MIME types and `<= 5 MB` (max 8 files), generate local object-URL previews (revoking URLs on destroy), and emit raw `File`/`Blob`s to `ProductEditorPage` for backend `FormData` upload.
4. **Update `ProductsPage` & `VariantStockMatrixComponent`**:
   - Replace hardcoded `'Tops'|'Bottoms'` tabs with live taxonomy filters from `TaxonomyApi.getTree()` + `Active`/`Inactive`/`All` filter (`?active=`), reading `?categoryId=` query param, with server-side pagination and debounced `searchTerm`.
   - Remove `row.variants` access from list table columns (no invented stock totals on list rows).
   - Fetch `CatalogApi.getById(product.id)` on drawer open to load real `variants[]`; compute `delta = newStock - currentStock` on inline stock edit (skip if `delta === 0`) and invalidate product detail + list queries after `204`.
   - Add Active/Inactive toggle and Soft Delete actions with confirmation and duplicate-submit guards.
5. **Update `ProductEditorPage`**:
   - Remove `?? INITIAL_MOCK_TAXONOMY` fallback.
   - Add required backend fields (`brand`, `subcategoryId`, `originalPrice >= 0.01`, `discountPercent 0..100` with live `basePrice` preview, optional `material`, `care`, `isNew`, `isFeatured`, variant `priceOverride` and `^#[0-9A-Fa-f]{6}$` hex validation) and bind backend `400 VALIDATION_ERROR` field errors via `applyFieldErrorsToForm()`.
   - Create via single multipart `POST /api/v1/admin/products`; edit via `PUT /api/v1/admin/products/{id}` + explicit variant/image sub-endpoint mutations (surfacing per-operation errors cleanly and re-fetching detail on partial failure).

#### D. Dependencies, Risks & Testing
- **Dependencies**: Phases 1, 2, 4; External Prerequisite #5 (backend Supabase Storage credentials) for image upload live testing (`[Blocked]` if unconfigured on backend).
- **Risks**: Edit-mode multi-call partial failures (e.g. duplicate SKU `409`); mitigated by validating duplicate SKUs client-side first and refreshing `getById` on error.
- **Testing**: `catalog.api.spec.ts`, `image-upload.component.spec.ts`, `products.page.spec.ts`, `product-editor.page.spec.ts`, `variant-stock-matrix.component.spec.ts`.

#### E. Acceptance Criteria & Approval Gate
- [ ] Product listing uses server-side pagination & verified filters without crashing on omitted `variants`.
- [ ] Product creation sends `multipart/form-data` (no direct Supabase upload, no Service Role Key in frontend).
- [ ] Inline stock updates send exact deltas and persist cleanly.
- [ ] All catalog specs pass. User approval required before Phase 6.

---

### Phase 6 — Inventory Management

#### A. Objective
Connect `InventoryPage` to real variant stock data and delta-based stock updates while cleanly handling the absence of a global backend variant listing endpoint.

#### B. Verified Backend Contracts & Limitations
- **Global Variant Listing**: **`[Unsupported]`** — Confirmed no `GET /api/v1/admin/variants` endpoint exists, and `GET /api/v1/admin/products` omits `variants`.
- **Available Verified Endpoints**:
  - `GET /api/v1/admin/dashboard/summary?lowStockThreshold=5` → authoritative **global** `lowStockVariantCount` (`[Verified]`).
  - `GET /api/v1/admin/products?active=true&page={p}&size={s}&searchTerm=...` → paginated active products (`[Verified]`).
  - `GET /api/v1/admin/products/{id}` → product with `variants[]` (`[Verified]`).
  - `PATCH /api/v1/admin/products/variants/{variantId}/stock` — Body: `{ quantity: Integer }` (**delta `+=`**; rejects negative result `400`, inactive/deleted product `409`) → `204` (`[Verified]`).

#### C. Tasks
1. **Create a bounded-concurrency, cancellable detail hydration utility (`src/app/shared/utils/concurrency.ts` — NEW + `.spec.ts`)**:
   - Runs async detail fetches with max concurrency (e.g., `4`), respects `AbortSignal` (immediately stopping queued fetches when page/filter changes), and avoids introducing any third-party dependency.
2. **Refactor `InventoryPage` (`src/app/features/inventory/inventory.page.ts`)**:
   - Remove `?? INITIAL_MOCK_PRODUCTS` fallback (`[Verified]` at line 244).
   - Load authoritative **Global Low Stock Alerts** metric from `AnalyticsApi.getSummary(5)` (`lowStockVariantCount`).
   - Load active products server-side (`size = 10` or `20` with Prev/Next pagination + debounced `searchTerm` + taxonomy filter), then hydrate variants for the current page via `queryClient.fetchQuery(['admin', 'products', 'detail', id], ..., { staleTime: 30_000 })` inside a TanStack Query `queryFn: ({ signal }) => ...` using bounded concurrency and `AbortSignal` stale-request cancellation.
   - **Strictly distinguish page-scoped vs global metrics**: Label metric cards clearly (`"SKUs on This Page"`, `"Units on This Page"`, `"Global Low Stock Alerts (≤ 5)"`, `"Out of Stock on This Page"`) so page-scoped totals are never misrepresented as warehouse-wide totals.
   - Update `-1`, `+5`, `+20` buttons to send exact **deltas** (`-1`, `5`, `20`) to `CatalogApi.adjustVariantStock(variant.id, delta)` with per-variant pending lock (preventing double-click drift) and invalidate `['admin', 'products']`, `['admin', 'inventory']`, and `['admin', 'analytics', 'summary']`.

#### D. Dependencies, Risks & Testing
- **Dependencies**: Phase 5.
- **Risks**: Rapid page/search switching could trigger overlapping detail batches; mitigated by `AbortSignal` + per-product TanStack Query cache + debounced search.
- **Testing**: `concurrency.spec.ts` (concurrency cap + abort cancellation), `inventory.page.spec.ts` (delta payload assertions, page-scoped vs global metric labels, zero mock fallback, error/empty states).

#### E. Acceptance Criteria & Approval Gate
- [ ] Stock adjustments send delta `{ quantity }` and prevent duplicate rapid clicks.
- [ ] Hydration uses bounded concurrency, caching, and stale-request cancellation.
- [ ] Page-scoped vs global totals are clearly distinguished in UI.
- [ ] All inventory specs pass. User approval required before Phase 7.

---

### Phase 7 — Orders & Payment Operations

#### A. Objective
Integrate `OrdersApi`, `OrdersPage`, and `OrderActionsComponent` with real order listing, order detail fetching, dedicated status transitions, payment reconciliation, and COD/KHQR business rules.

#### B. Verified Backend Contracts (`AdminOrderController` & `AdminPaymentController`, `ROLE_ADMIN`)
- `GET /api/v1/admin/orders` — Query: `status`, `customerId` (`UUID`), `orderNumber` (partial match), `createdFrom`, `createdTo`, `page` (0-based), `size`, `sort` → `PaginationResponse<OrderSummaryResponse[]>`.
- `GET /api/v1/admin/orders/{orderId}` (`UUID`) → `SuccessResponse<OrderDetailResponse>` (`shippingAddress`, `items`, `statusHistory`, `subtotal`, `shippingFee`, `discountAmount`, `totalAmount`, `paymentMethod`, `currency`, `paymentTransactionId`, `refundWindowDays`, `refundEligibleUntil`, etc.).
- Dedicated transitions (`POST`, optional `{ note?: string }` `<=500` chars → `SuccessResponse<OrderDetailResponse>`):
  - `/process` (`PAID -> PROCESSING`)
  - `/ready-for-pickup` (`PROCESSING -> READY_FOR_PICKUP`)
  - `/dispatch` (`READY_FOR_PICKUP -> DISPATCHED`)
  - `/out-for-delivery` (`DISPATCHED -> OUT_FOR_DELIVERY`)
  - `/deliver` (`OUT_FOR_DELIVERY -> DELIVERED`; **auto-settles COD payment as `PAID`**)
  - `/cancel` (`PAYMENT_PENDING|PAID|PROCESSING|READY_FOR_PICKUP -> CANCELLED`; releases reservations/restocks COD + releases promotion usage)
  - `/refund` (`PAID|PROCESSING|READY_FOR_PICKUP|DELIVERED -> REFUNDED`; **COD strictly prohibited before `DELIVERED`** → `409 Conflict`)
- `POST /api/v1/admin/payments/{orderId}/reconcile` → `SuccessResponse<AdminPaymentDetailResponse>` (returns `503` if `BAKONG_API_TOKEN` is unconfigured).

#### C. Tasks
1. **Separate `OrderSummary` vs `OrderDetail` models (`src/app/models/order.ts`)** and add a payment-method-aware transition resolver `getAllowedOrderTransitions(status, paymentMethod)` that **never offers `REFUNDED` for `CASH_ON_DELIVERY` orders before `DELIVERED`**.
2. **Refactor `OrdersApi` (`src/app/api/orders.api.ts`)**:
   - Wire `list()` with verified params (`status`, `customerId`, `orderNumber`, `createdFrom`, `createdTo`, `page`, `size`, `sort`) and `normalizePaginationResponse`.
   - Wire `getById(orderId)` with `unwrapSuccessResponse`.
   - Route each target status to its dedicated endpoint (`/process`, `/ready-for-pickup`, `/dispatch`, `/out-for-delivery`, `/deliver`, `/cancel`, `/refund`) with optional `{ note }`.
   - Add `reconcilePayment(orderId)` calling `POST /admin/payments/{orderId}/reconcile`.
   - Remove live calls to unsupported `/courier-suggestions` and `/assign-courier`.
3. **Update `OrdersPage` (`src/app/features/orders/orders.page.ts`)**:
   - Adapt table columns to `OrderSummary` (`orderNumber`, `paymentMethod`, `itemCount`, `totalAmount`/`currency`, `status`, `createdAt`) with server-side pagination, debounced `orderNumber` search, date filters, and `?customerId=` / `?orderId=` query param support.
   - Replace `size: 100` `allOrdersQuery` with backend `orderStatusCounts` (from dashboard summary/analytics, clearly scoped if windowed).
   - Fetch `OrdersApi.getById(selectedOrderId)` when opening the drawer; render real `shippingAddress`, `items`, `subtotal`, `shippingFee`, `discountAmount`, `paymentMethod`, `paymentTransactionId`, and `statusHistory` timeline (removing hardcoded `"FREE"` shipping and `"Standard Direct Payment"`).
4. **Update `OrderActionsComponent` (`src/app/features/orders/order-actions.component.ts`)**:
   - For `PAYMENT_PENDING` (`BAKONG_KHQR`), call `reconcilePayment(orderId)` (display clear notice on `503`).
   - For `READY_FOR_PICKUP -> DISPATCHED`, call `POST /dispatch` directly (no broken courier picker).
   - For `CANCELLED`/`REFUNDED`, confirm via `ConfirmDialogService` and send optional admin note.
   - Prevent duplicate submissions while busy; invalidate `['orders']`, `['orders', orderId]`, and `['admin', 'analytics']`.

#### D. Dependencies, Risks & Testing
- **Dependencies**: Phase 2 (and External Prerequisite #6 for live Bakong reconciliation).
- **Risks**: `OrderSummaryResponse` omits customer name; drawer must gracefully handle loading/error states on `getById`.
- **Testing**: `orders.api.spec.ts`, `orders.page.spec.ts`, `order-actions.component.spec.ts` verifying every dedicated URL, COD pre-delivery refund prevention, drawer detail fetch, and `409`/`503` error handling.

#### E. Acceptance Criteria & Approval Gate
- [ ] All supported order transitions call verified dedicated endpoints.
- [ ] COD orders cannot trigger pre-delivery refund from UI.
- [ ] Drawer renders real detail DTO fields and status history.
- [ ] All orders specs pass. User approval required before Phase 8.

---

### Phase 8 — Customers, Promotions, Reviews & Settings

#### A. Objective
Integrate Customers (Users), Promotions, Reviews, and Store Settings with verified backend endpoints, pagination, and validation rules, while excluding unsupported review moderation and gating unsupported Settings tabs.

#### B. Verified Backend Contracts (`ROLE_ADMIN`)
- **Users (`AdminUserController`)**: `GET /api/v1/admin/users` (`searchTerm`, `role`, `active`, `page`, `size`, `sort`) → `PaginationResponse<UserResponse[]>`; `GET /api/v1/admin/users/{userId}` → `SuccessResponse<UserResponse>`.
- **Promotions (`AdminPromotionController`)**: `GET /api/v1/admin/promotions` (`code`, `isActive`, `discountType`, `page`, `size`, `sort`) → `PaginationResponse<PromotionResponse[]>`; `GET/POST/PUT /api/v1/admin/promotions/{id?}`; `PATCH /{id}/status?isActive=true|false` (`204`); `DELETE /{id}` (`204`, `409` if `timesUsed > 0`).
- **Reviews (`AdminReviewController`)**: `GET /api/v1/admin/reviews` (`productId`, `userId`, `minRating`, `maxRating`, `page`, `size`, `sort`) → `PaginationResponse<ReviewResponse[]>`; `DELETE /api/v1/admin/reviews/{reviewId}` (`204`).
- **Settings (`AdminStoreSettingsController`)**: `GET /api/v1/admin/settings` → `SuccessResponse<AdminStoreSettingsResponse>`; `PUT /api/v1/admin/settings` (`UpdateStoreSettingsRequest`: `storeName`, `supportEmail`, `supportPhone`, `currency: USD|KHR`, `exchangeRateKhr: 1.00..999999.99`, `vatNumber?`, `autoAssignCouriers`, optional payment toggles); `PATCH /api/v1/admin/settings/payment-methods` (`bakongKhqrEnabled`, `cashOnDeliveryEnabled`, `defaultPaymentMethod` — at least one enabled, default must be enabled).

#### C. Tasks
1. **Customers (`customers.api.ts`, `models/customer.ts`, `customers.page.ts`)**: Point to `/admin/users?role=ROLE_CUSTOMER&searchTerm=...` (paginated); render real `UserResponse` fields (`fullName`, `email`, `phoneNumber`, `tier`, `active`, `createdAt`); on drawer open, fetch `GET /admin/users/{id}` + `GET /admin/orders?customerId={id}&page=0&size=10` for real recent orders; drill down to `/orders?customerId={id}`.
2. **Promotions (`promotions.api.ts`, `models/promotion.ts`, `promotions.page.ts`)**: Unwrap `PaginationResponse`; map `startsAt`, `expiresAt`, `maxUsage`, `maxUsagePerUser`, `timesUsed`, `maxDiscountAmount`; switch toggle to `PATCH /{id}/status?isActive=...` (`204`); add Edit (`PUT`) and Delete (`DELETE`, disabled when `timesUsed > 0` with `409` guidance); remove `INITIAL_MOCK_PROMOTIONS` fallback; map validation errors to form fields.
3. **Reviews (`reviews.api.ts`, `models/review.ts`, `reviews.page.ts`)**: Unwrap `PaginationResponse`; map `reviewerName`; remove `INITIAL_MOCK_REVIEWS` fallback and **remove unsupported Approve/Flag/status moderation UI**; add rating filters (`minRating`/`maxRating`) and confirmed `DELETE /admin/reviews/{id}` action.
4. **Settings (`settings.api.ts`, `models/settings.ts`, `settings.page.ts`)**: Switch to `GET/PUT /admin/settings` + `PATCH /admin/settings/payment-methods`; align form fields & validators (`storeName`, `supportEmail`, `supportPhone`, `currency`, `exchangeRateKhr >= 1`, `vatNumber`, `autoAssignCouriers`, payment method toggles enforcing ≥ 1 enabled and valid default); disable/defer unsupported API Keys & Webhooks tabs cleanly (finalized with independent feature flags in Phase 10).

#### D. Dependencies, Risks & Testing
- **Dependencies**: Phase 7 (for `?customerId=` order drill-down).
- **Risks**: Submitting `PUT /admin/settings` without `exchangeRateKhr` or `autoAssignCouriers` fails with `400 VALIDATION_ERROR`; client-side validators + `applyFieldErrorsToForm` prevent silent failures.
- **Testing**: Updated specs for all 4 APIs and all 4 pages covering pagination, validation errors, `409` used-promotion delete, review deletion, and payment-toggle invariants.

#### E. Acceptance Criteria & Approval Gate
- [ ] All 4 modules consume verified paginated/enveloped backend responses with zero mock fallbacks.
- [ ] Unsupported review moderation and API Keys/Webhooks never emit 404 requests.
- [ ] All module specs pass. User approval required before Phase 9/10.

---

### Phase 9 — Additional Existing Backend Features *(Independently Approvable Sub-Phases)*

> **Governance Rule**: Each sub-phase below exposes already-implemented backend endpoints and is **optional and independently reviewable/approvable**. Do **not** bundle them into a single mandatory implementation step.

#### Sub-Phase 9A — Payments Ledger & Reconciliation (`/payments`)
- **Backend APIs (`[Verified]`, `AdminPaymentController`)**: `GET /api/v1/admin/payments` (`status`, `orderId`, `orderNumber`, `currency`, `createdFrom`, `createdTo`, `Pageable`), `GET /api/v1/admin/payments/{orderId}`, `POST /api/v1/admin/payments/{orderId}/reconcile`.
- **Scope**: `models/payment.ts`, `api/payments.api.ts`, `features/payments/payments.page.ts` (+ `.spec.ts`) with Summary vs Detail DTO separation, status history drawer, and KHQR reconciliation action.
- **Approval Gate**: Independent review & approval required.

#### Sub-Phase 9B — Refund Requests Queue (`/refunds`)
- **Backend APIs (`[Verified]`, `AdminRefundController`)**: `GET /api/v1/admin/refunds` (`status`, `orderId`, `customerId`, `orderNumber`, `Pageable`), `GET /api/v1/admin/refunds/{refundId}`, `POST /{refundId}/approve` (`{ note? }`), `POST /{refundId}/reject` (`{ note }` required), `POST /{refundId}/complete` (`{ payoutReference }` required, `restockInventory?`, `note?`).
- **Scope**: `api/refunds.api.ts`, `features/refunds/refunds.page.ts` (+ `.spec.ts`) with status tabs (`REQUESTED|APPROVED|REJECTED|COMPLETED`), validation-bound reject/complete dialogs, and cache invalidation on Orders & Dashboard summary.
- **Approval Gate**: Independent review & approval required.

#### Sub-Phase 9C — Storefront Banners CMS (`/banners`)
- **Backend APIs (`[Verified]`, `AdminBannerController`)**: `GET/POST /api/v1/admin/banners`, `GET/PUT/DELETE /{bannerId}`, `PATCH /{bannerId}/status?isActive=...`, `PATCH /reorder` (`{ orderedIds }`).
- **Scope**: `models/banner.ts`, `api/banners.api.ts`, `features/banners/banners.page.ts` (+ `.spec.ts`) with `^https?://.+` image URL validation + preview, active toggle, move up/down reorder, and delete.
- **Approval Gate**: Independent review & approval required.

#### Sub-Phase 9D — Product & Variant Soft-Delete Trash & Restore
- **Backend APIs (`[Verified]`, `AdminProductController`)**: `GET /api/v1/admin/products/deleted`, `PATCH /products/{id}/restore`, `DELETE /products/{id}/permanent`, `DELETE /products/deleted`, plus `/products/variants/deleted`, `/restore`, `/permanent`.
- **Scope**: Add `"Trash"` view mode in `ProductsPage` (+ `CatalogApi` methods & specs) with restore, permanent delete, and clear-all confirmations.
- **Approval Gate**: Independent review & approval required.

#### Sub-Phase 9E — User Role/Status Administration & Dashboard Top Products
- **Backend APIs (`[Verified]`)**: `PATCH /api/v1/admin/users/{userId}/role` (`{ role, reason? }`), `PATCH /api/v1/admin/users/{userId}/status` (`{ active, reason? }`), `GET /api/v1/admin/dashboard/top-products`.
- **Scope**: Add role/status controls to `CustomersPage` (disabling self-demotion and self-deactivation) and Top-Selling Products widget to `DashboardPage` (+ specs).
- **Approval Gate**: Independent review & approval required.

---

### Phase 10 — Unsupported Features & UI Cleanup

#### A. Objective
Ensure every feature lacking backend support is controlled by explicit feature flags decoupled from `environment.useMockData`, remove misleading static chrome/badges, and confirm mock functionality is never presented as real backend data.

#### B. Tasks
1. **Create Independent Feature Flags (`src/app/core/config/feature-flags.ts` — NEW)**
   - Define explicit capability flags **strictly separate from `environment.useMockData`**:
     ```ts
     export interface FeatureFlags {
       readonly couriersEnabled: boolean;
       readonly dispatchMapEnabled: boolean;
       readonly apiKeysEnabled: boolean;
       readonly webhooksEnabled: boolean;
       readonly reviewModerationEnabled: boolean;
     }
     ```
   - Default all 5 to `false` (reflecting verified backend capability truth) regardless of `useMockData`, so mock mode does not falsely advertise unsupported backend features as live capabilities.
2. **Gate Unsupported Routes, Navigation & Tabs**
   - Hide disabled entries from `AdminSidebarComponent`, `CommandPaletteComponent` (`src/app/shared/command-palette/command-palette.component.ts`), and `DashboardPage` hero button (`"Dispatch Hub"`).
   - Add a lightweight `featureEnabledGuard` (or explicit `"Feature Deferred — Backend Support Pending"` banner inside `CouriersPage` and `DispatchMapPage`) so direct URL navigation never fires 404 requests or starts `FleetRealtimeService` simulated couriers.
   - Hide or explicitly disable API Keys & Webhooks tabs in `SettingsPage` based on `featureFlags.apiKeysEnabled` / `featureFlags.webhooksEnabled`.
3. **Clean Up Static Chrome & Mock Leakage**
   - Remove hardcoded sidebar badges (`'Live'`, `'Stock Alert'`, `'24'`, `'14 Active'`, `'Active'`) from `AdminSidebarComponent` (replace with real cached metrics where appropriate or omit).
   - Remove static `"Supabase Realtime: Connected"` pill and fake sync notification toast from `HeaderComponent` (`src/app/layout/header.component.ts`).
   - Audit entire `src/app/features/**` and `src/app/shared/**` tree to verify **zero** runtime imports from `src/app/core/mock/**`.

#### C. Dependencies, Risks & Testing
- **Dependencies**: Phases 3–8.
- **Testing**: Unit tests verifying disabled feature flags hide nav links, prevent HTTP calls on gated pages, and confirm zero `INITIAL_MOCK_*` imports outside `src/app/core/mock/`.

#### D. Acceptance Criteria & Approval Gate
- [ ] Feature flags are cleanly decoupled from `environment.useMockData`.
- [ ] Zero unsupported features trigger 404s or show simulated/mock data in live mode.
- [ ] Zero misleading hardcoded badges or realtime status pills remain. User approval required before Phase 11.

---

### Phase 11 — Final Regression & Production Readiness

> **Strict Principle**: Passing unit tests and completing `npm run build` proves **build integrity only**—never declare the application **production-ready** until Stage 3 (Production Deployment Verification) passes against the live deployed environment.

#### A. Objective
Upgrade `DataTableComponent` for consistent server-side pagination/debounced search where still needed, stabilize all regression tests, and execute three strictly separated verification stages.

#### B. Pre-Verification Stabilization Tasks
1. **Standardize Server-Side Pagination & Debounced Search in `DataTableComponent` (`src/app/shared/data-table/data-table.component.ts`)**:
   - Add optional manual server-side mode (`manualPagination`, `totalElements`, `pageIndex`, `pageSize`, `pageChange`, `pageSizeChange`, `searchChange` debounced via existing `use-debounced.ts`) while keeping client-side mode available for small lists. Ensure filter/search changes reset `page` to `0`.
2. **Synchronize `e2e-scenarios.spec.ts` & Mock Interceptor (Optional Offline Dev Support)**:
   - Update scenario tests to assert real backend contracts and envelopes.

#### C. Three Strictly Separated Verification Stages

##### Stage 1 — Local Integration Testing *(Against Local/Staging Spring Boot + Supabase JWT + PostgreSQL)*
- [ ] Backend running in `supabase-jwt` mode with `http://localhost:4200` allowed in CORS.
- [ ] `ROLE_ADMIN` login succeeds via Supabase Auth + `GET /api/v1/users/me`; `ROLE_CUSTOMER` and inactive accounts are blocked.
- [ ] Account switch and logout wipe session, profile, and TanStack Query cache.
- [ ] Full live CRUD & read verification across Dashboard, Taxonomy, Products (including multipart image upload if backend storage is configured), Inventory (verify delta stock math in DB), Orders (lifecycle transitions + COD refund restriction + KHQR reconcile if Bakong token is configured), Customers, Promotions (including `409` on deleting used promo), Reviews (`DELETE`), Store Settings (including payment method toggles), and any approved Phase 9 sub-phases.
- [ ] Verify real error states (`400` field errors, `401` sign-out, `403`, `409`, network down) without any silent mock fallback.

##### Stage 2 — Production Build Verification *(Local Artifact Verification Only — NOT Production Readiness)*
- [ ] `npm test` passes 100% of unit and scenario tests.
- [ ] `npm run build` (`--configuration production`) succeeds with zero TypeScript errors and stays within `angular.json` budgets (1 MB warning / 2 MB error initial; 4 kB / 8 kB component styles).
- [ ] Confirm `environment.ts` has `production: true`, `useMockData: false`, real production `apiBaseUrl` / `supabaseUrl` / public `supabaseAnonKey`, and **zero** private credentials or `placeholder-*` strings.

##### Stage 3 — Production Deployment Verification *(Required Before Declaring Production-Ready)*
- [ ] Deployed Admin Portal origin is whitelisted in production backend `APP_CORS_ALLOWED_ORIGINS` (verified via real browser preflight, zero CORS console errors).
- [ ] Real HTTPS Supabase Auth ES256 login + `GET /api/v1/users/me` succeeds in production browser.
- [ ] Real production `catalog-media` image upload via backend multipart endpoint succeeds and renders via CDN.
- [ ] Real production Bakong KHQR payment reconciliation (if enabled) and order/refund flows verified against production/staging safeguards.
- [ ] Unsupported modules remain safely gated behind feature flags with zero 404 console noise.

#### D. Final Completion Criteria
- [ ] All 3 verification stages explicitly recorded as Passed (or Stage 3 items explicitly marked **Unverified** / **Blocked** if not yet deployed—never falsely claimed as production-ready).
