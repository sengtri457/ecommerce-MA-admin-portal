# Phase 0 Verification Report — Integration Contract & Environment Verification

**Date**: 2026-12-29  
**Phase**: Phase 0 — Integration Contract & Environment Verification (Inspection & Verification Only)  
**Frontend Repository**: `ecommerce-MA-admin-portal` (Angular 21.1.0, TypeScript ~5.9.2)  
**Backend Repository**: `ecommerce-MA-backend` (Spring Boot 4.1.2, Java 21)  
**Backend API Base URL**: `/api/v1`  
**Roadmap Reference**: `docs/frontend-api-integration-roadmap.md`

> **Strict Boundary Compliance**: Zero frontend application source files, zero backend source/configuration files, zero database schemas/migrations, and zero dependencies were modified or installed during Phase 0. The only new file created is this report.

---

## A. Executive Summary

### Overall Integration Readiness
- **Source-Code Contract Verification**: **Complete (Verified)**. All 11 priority backend API areas, response envelopes, pagination semantics, error handling, JWT authentication/provisioning, CORS configuration, and multipart image upload mechanics were verified directly against actual Spring Boot Java source code and Flyway/Supabase SQL migrations.
- **Frontend Baseline Health**: **Healthy (Verified)**. Dependencies are already installed (`node_modules` present). TypeScript strict checks (`tsc --noEmit` on app & spec tsconfigs), the Angular production build (`npm run build`), and all existing automated tests (`44` files / `167` tests via Vitest) pass with zero errors.
- **Live Runtime Verification**: **Blocked / Unavailable**. No Spring Boot backend process is currently listening on `http://localhost:8080` (only PostgreSQL on `5432` and the Angular dev server on `4200` are listening), no `.env` files exist in either repository, and frontend environment files still contain placeholder Supabase/API values. Consequently, live HTTP/CORS/JWT/storage verification could not be executed.

### Key New Discoveries (Beyond Initial Roadmap Assumptions)
1. **Local CORS Default Already Updated in Backend Working Tree (Uncommitted)**: `backend/src/main/resources/application.properties` line 34 currently has an uncommitted local modification adding `http://localhost:4200` to `app.cors.allowed-origins` (`http://localhost:5173,http://localhost:3000,http://localhost:9000,http://localhost:4200`), and `CorsConfig.java` uses `setAllowedOriginPatterns(...)`. However, `CorsConfig.java` line 16 still has the narrower annotation fallback (without `4200`), the `application.properties` change is uncommitted, and runtime preflight remains unverified while the backend is stopped.
2. **Multipart Product Creation Uses `@ModelAttribute` + Custom `Converter<String, ProductRequest>`**: `POST /api/v1/admin/products` binds `ProductMultipartRequest` via `@ModelAttribute` and `StringToProductRequestConverter` (`objectMapper.readValue(source, ProductRequest.class)`), **not** `@RequestPart("product")`. The frontend must append `product` as a JSON string field in `FormData` (and verify multipart binding at runtime in Phase 5).
3. **Max Image Count (`8`) Is Configured in Properties Only**: `supabase.max-product-images=8` is defined in `application.properties` and `SupabaseProperties.java`, but `ProductServiceImpl.uploadImages(...)` does not currently enforce the count limit in Java—only per-file size (`5 MB` / `5242880` bytes), total request size (`45 MB`), and magic-byte validation (`JPEG`, `PNG`, `WebP`) are enforced server-side.
4. **Product DTO Omits `isActive` Everywhere on Non-Deleted Responses**: Neither `GET /api/v1/admin/products` nor `GET /api/v1/admin/products/{id}` returns an `isActive` boolean on `ProductResponse` (only `AdminDeletedProductResponse` includes `isActive`). Active/inactive filtering relies exclusively on `?active=true|false`.
5. **Direct Customer-to-Order Drill-Down Mismatch**: `CustomersPage.drillDownToOrders()` navigates to `/orders?search=<customerName>`, whereas `GET /api/v1/admin/orders` filters only by `customerId` (UUID) and `orderNumber` (partial match)—not customer name.

### Major Risks
1. **Silent Mock Fallbacks in Live Mode**: Five feature pages (`CategoriesPage`, `InventoryPage`, `ProductEditorPage`, `PromotionsPage`, `ReviewsPage`) directly import `INITIAL_MOCK_*` arrays via `??` fallbacks, and `FleetRealtimeService` falls back to simulated Phnom Penh GPS telemetry on channel error/timeout.
2. **Destructive Inventory Stock Bug Risk**: Frontend sends absolute `{ stockQuantity }` to `PATCH /admin/variants/{id}/stock`, while backend expects a signed delta `{ quantity }` (`+=`) at `PATCH /api/v1/admin/products/variants/{variantId}/stock` and returns `204 No Content`. Sending an absolute value as a delta would corrupt inventory counts.
3. **Auth Authority Split & `dev-basic` Incompatibility**: Frontend checks Supabase `app_metadata.role` and ignores null sessions in `onAuthStateChange`. Backend ignores JWT role claims completely, enforces PostgreSQL `public.users.role`, and throws `401` on UUID-dependent endpoints when running in default `dev-basic` mode (`username = "admin"`).
4. **Multipart Storage Unavailable in Local Profile**: `supabase.url` and `supabase.service-role-key` are bound only in `application-supabase.properties`, not `application.properties` or `application-local.properties`. Running locally without the `supabase` profile or explicit storage credentials will cause product image uploads to fail (`400`/`500` on null URI or `503 STORAGE_ERROR` on blank key).

### Critical Blockers
| # | Blocker | Severity | Blocks |
|---|---|---|---|
| B1 | Spring Boot backend is not running locally on port `8080` | **Critical** | Live runtime verification (`/actuator/health`, `/v3/api-docs`, CORS, public & admin GET checks) |
| B2 | Backend defaults to `app.security.mode=dev-basic` (no `.env` / `supabase` profile active) | **Critical** | Live Supabase JWT auth & `/api/v1/users/me` verification (Phase 2 live testing) |
| B3 | Frontend `environment.ts` and `environment.development.ts` contain placeholder `supabaseUrl` / `supabaseAnonKey` and no authorized Supabase test account credentials are configured | **Critical** | Live login, `ROLE_ADMIN` vs `ROLE_CUSTOMER` RBAC testing |
| B4 | Backend Supabase Storage (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, bucket `catalog-media`) unverified at runtime | **High** | Live product image upload verification (Phase 5 live testing) |
| B5 | Backend `application.properties` CORS update (`http://localhost:4200`) is uncommitted and production frontend origin is not yet confirmed | **Medium** | Reproducible team/staging/production CORS behavior |

### Can Phase 1 Safely Begin?
- **Strict Gate Status**: **Phase 0 runtime acceptance criteria are NOT fully met** (live backend health, OpenAPI cross-check, CORS preflight, and `/api/v1/users/me` JWT verification are currently **BLOCKED** because the backend is not running and Supabase credentials are not configured).
- **Recommendation**:
  - **Option A (Recommended if backend runtime is not ready today)**: Approve Phase 0 **conditionally** with live runtime checks explicitly deferred as **Blocked**, and proceed to **Phase 1 (Frontend API Foundation)** only—because Phase 1 consists purely of contract-verified HTTP adapters, envelope guards, `AuthTokenProvider`, interceptor cleanup, and unit tests that can be 100% validated offline against the verified Java contracts. **Hard-block Phase 2 live verification** until Blockers B1–B3 are resolved.
  - **Option B (Strictest Gate)**: Hold Phase 1 until the backend owner starts the Spring Boot backend in `supabase-jwt` mode with a test `ROLE_ADMIN` account and we execute the remaining live runtime probes.

---

## B. Frontend Baseline

### Tooling & Versions
- **Node.js**: `v24.14.1`
- **npm**: `11.12.1` (`package.json` specifies `packageManager: "npm@11.14.0"`)
- **Angular**: `21.1.0` (`@angular/core`, `@angular/common`, `@angular/router`, `@angular/forms`, `@angular/platform-browser`, `@angular/compiler`, `@angular/compiler-cli`; `@angular/cdk: ^21.2.14`; `@angular/cli` & `@angular/build: ^21.1.2`)
- **TypeScript**: `~5.9.2` (`strict: true`, `strictTemplates: true`, `strictInjectionParameters: true`, `noPropertyAccessFromIndexSignature: true`, `target: ES2022`)
- **Testing**: `vitest ^4.0.8` (resolved runtime `v4.1.12`) + `jsdom ^27.1.0` via `@angular/build:unit-test`
- **Linting**: No ESLint or `lint` npm script configured (only Prettier formatting config in `package.json`).

### Architecture & Dependencies
- **Component Style**: Standalone components, Angular Signals, `ChangeDetectionStrategy.OnPush`, zone-based change detection (`provideZoneChangeDetection({ eventCoalescing: true })`), `withComponentInputBinding()`.
- **Data Fetching & Caching**: `@tanstack/angular-query-experimental ^5.107.1` (`staleTime: 30_000`, `retry: 1`).
- **Tables**: `@tanstack/angular-table ^9.3.1` (`DataTableComponent` currently implements client-side pagination, sorting, and filtering only).
- **UI & Charts & Maps**: Tailwind CSS `^4.3.5` (`@tailwindcss/postcss`), `@spartan-ng/brain ^1.9.0`, `echarts ^6.1.0` + `ngx-echarts ^21.0.0`, `mapbox-gl ^3.34.2`.
- **Auth SDK**: `@supabase/supabase-js ^2.119.0` (`src/app/core/supabase.client.ts`).
- **HTTP Pipeline (`src/app/app.config.ts`)**: `provideHttpClient(withInterceptors([authInterceptor, errorInterceptor, mockInterceptor]))`.

### Existing API Services & Models
- **API Services (`src/app/api/`)**:
  1. `analytics.api.ts` — `/admin/analytics/summary`, `/admin/analytics/revenue`
  2. `catalog.api.ts` — `/admin/products`, `/admin/products/:id`, `/admin/variants/:id/stock`
  3. `couriers.api.ts` — `/admin/couriers`, `/admin/couriers/:id/shift`
  4. `customers.api.ts` — `/admin/customers`, `/admin/customers/:id`
  5. `orders.api.ts` — `/admin/orders`, `/admin/orders/:id`, `/transition`, `/courier-suggestions`, `/assign-courier`
  6. `promotions.api.ts` — `/admin/promotions`, `/:id/toggle`, `DELETE /:id`
  7. `reviews.api.ts` — `/admin/reviews`, `/:id/status`
  8. `settings.api.ts` — `/admin/settings/profile`, `/api-keys*`, `/webhooks*`
  9. `taxonomy.api.ts` — `/admin/taxonomy/tree`, `/categories`, `/subcategories`
- **Models (`src/app/models/`)**: `analytics.ts`, `courier.ts`, `customer.ts`, `order.ts`, `pagination.ts` (`PagedResponse<T>`), `product.ts`, `promotion.ts`, `review.ts`, `settings.ts`, `taxonomy.ts`. No `user.ts`, `payment.ts`, `refund.ts`, or `banner.ts` models exist yet.

### Authentication & HTTP Interceptors
- `src/app/core/supabase.client.ts`: Initializes singleton `createClient(environment.supabaseUrl, environment.supabaseAnonKey)`.
- `src/app/core/auth/auth.service.ts`:
  - Checks `session.user.app_metadata?.['role']` (`'ADMIN' || 'ROLE_ADMIN'`) for `isAdmin`.
  - `onAuthStateChange` only updates `_session` when `session` is truthy—**ignores `null` sessions** (`SIGNED_OUT` / expired refresh tokens do not clear state).
  - Supports `signInAsDemoAdmin()` persisted via `localStorage['ma_mock_session']` when `environment.useMockData === true`.
  - Does not call `GET /api/v1/users/me` and does not clear TanStack `QueryClient` on logout or account switch.
- `src/app/core/auth/admin.guard.ts`: Awaits `auth.ready`, redirects missing session to `/login`, non-admin to `/unauthorized`.
- `src/app/core/auth/login.page.ts`: Pre-fills hardcoded demo credentials (`admin@ma-store.com.kh` / `admin123456`) even when `isMockMode === false`; checks `app_metadata.role` on login response.
- `src/app/core/http/auth.interceptor.ts`: Injects `AuthService` (future circular DI risk once `AuthService` uses `HttpClient`), attaches `Authorization: Bearer <token>` only when `req.url.startsWith(environment.apiBaseUrl)`. Does not send `X-Request-ID`.
- `src/app/core/http/error.interceptor.ts`: On `401`, calls `auth.signOut()` + navigates `/login` (not deduplicated across concurrent requests); on `403`, navigates `/unauthorized`; re-throws raw `HttpErrorResponse` without normalizing `ErrorResponse`.

### Mock-Data Implementation & Secret Hygiene
- `src/app/core/mock/mock.interceptor.ts`: Intercepts 22 mocked routes under `environment.apiBaseUrl` when `environment.useMockData === true` (with 150ms simulated delay); passes through `next(req)` when `useMockData === false`.
- `src/app/core/mock/mock-db.service.ts` + 8 seed files in `src/app/core/mock/data/` (`mock-orders`, `mock-couriers`, `mock-products`, `mock-customers`, `mock-taxonomy`, `mock-promotions`, `mock-reviews`, `mock-settings`).
- **Direct Feature-Page Mock Imports (Leakage Risk)**:
  - `categories.page.ts:18,336` (`?? INITIAL_MOCK_TAXONOMY`)
  - `inventory.page.ts:8,248` (`?? INITIAL_MOCK_PRODUCTS`)
  - `product-editor.page.ts:28,390` (`?? INITIAL_MOCK_TAXONOMY`)
  - `promotions.page.ts:17,253` (`?? INITIAL_MOCK_PROMOTIONS`)
  - `reviews.page.ts:17,192` (`?? INITIAL_MOCK_REVIEWS`)
  - `fleet-realtime.service.ts:96-103` (falls back to `startMockTelemetry()` on `CHANNEL_ERROR`, `TIMED_OUT`, or exception even when `useMockData === false`).
- **Environment & Secret Hygiene Audit**:
  - `src/environments/environment.ts`: `production: true`, `useMockData: false`, `apiBaseUrl: 'https://api.example.com/api/v1'`, placeholder `supabaseUrl`, `supabaseAnonKey`, `mapboxToken`.
  - `src/environments/environment.development.ts`: `production: false`, `useMockData: true`, `apiBaseUrl: 'http://localhost:8080/api/v1'`, placeholder `supabaseUrl`, `supabaseAnonKey`, `mapboxToken`.
  - Full scan of `src/**/*.ts` confirmed **zero** Supabase Service Role Keys, JWT tokens (`eyJhbGci...`), DB passwords, or Bakong API tokens in the frontend repository.

### Feature Modules, Layout & Shared Components
- **Routes (`src/app/app.routes.ts`)**: `/login`, `/unauthorized`, and `adminGuard`-protected shell (`AdminShellComponent`) hosting `/dashboard`, `/products`, `/products/new`, `/products/:id`, `/products/:id/edit`, `/categories`, `/inventory`, `/orders`, `/dispatch`, `/couriers`, `/customers`, `/promotions`, `/reviews`, `/settings`.
- **Layout (`src/app/layout/`)**: `AdminShellComponent`, `AdminSidebarComponent` (hardcoded user `"Bun Sengtri"` / `"Lead Store Admin"` and static badges `'Live'`, `'Stock Alert'`, `'24'`, `'14 Active'`, `'Active'`), `HeaderComponent` (static `"Supabase Realtime: Connected"` pill and fake sync notification toast), `BreadcrumbsComponent`.
- **Shared (`src/app/shared/`)**: `DataTableComponent`, `ImageUploadComponent`, `CommandPaletteComponent` + `CommandPaletteService`, `ConfirmDialogComponent` + `ConfirmDialogService`, `ToastContainerComponent` + `ToastService`, `StatusBadgeComponent`, `CopyButtonComponent`, `use-debounced.ts`.

### Baseline Verification Results
| Check | Exact Command | Exit Code | Result |
|---|---|---|---|
| Node & npm & `node_modules` | `node -v; npm -v; Test-Path node_modules` | `0` | Node `v24.14.1`, npm `11.12.1`, `node_modules` present (`True`) |
| TypeScript App Check | `npx --no-install tsc --noEmit -p tsconfig.app.json` | `0` | Pass (0 errors) |
| TypeScript Spec Check | `npx --no-install tsc --noEmit -p tsconfig.spec.json` | `0` | Pass (0 errors) |
| Production Build | `npm run build` | `0` | Pass in `10.653s`; initial bundle `938.55 kB` raw / `228.98 kB` estimated transfer (within 1 MB warn / 2 MB error budget) |
| Automated Unit Tests | `npx --no-install ng test --watch=false` | `0` | Pass: **44 / 44 test files**, **167 / 167 tests** in `5.27s` |
| Lint Check | *(None configured)* | N/A | No ESLint or `npm run lint` script present in `package.json` |

### Existing Pre-Integration Issues (Classified Separately from Integration Gaps)
1. **No Linter Configured**: No ESLint script/config exists to enforce code style or unused-import checks automatically.
2. **Large Lazy Chunks**: `dispatch-map-page` lazy chunk is `1.93 MB` raw (`438.87 kB` transfer due to `mapbox-gl`) and ECharts lazy chunk (`index`) is `1.14 MB` raw (`311.67 kB` transfer). Both are lazy-loaded so initial budget passes (`938.55 kB < 1 MB`), though initial bundle is within ~61 kB of the 1 MB warning threshold.
3. **Auth State Hygiene Bugs**: `AuthService.onAuthStateChange` ignores `null` sessions; `LoginPage` pre-populates hardcoded demo credentials unconditionally; `errorInterceptor` does not guard against concurrent `401` redirects.
4. **Hardcoded Placeholder Chrome**: Sidebar hardcodes `"Bun Sengtri"` and static nav counts; Dashboard hardcodes KPI subtexts (`"91.8%"`, `"28 packaging"`, `"92% Busy"`, `"24.5 min"`, `"3 items"`) and synthesizes a fake `0.42x` `"Leather Goods"` chart series.

---

## C. Backend API Contract Inventory

> **Status Legend**:
> - `Verified (Source)` — Confirmed directly from Spring Boot Java controllers, DTOs, mappers, services, and `SecurityConfig`.
> - `Runtime: Unavailable` — Backend process was not running on `localhost:8080` during Phase 0; requires live runtime confirmation once backend is started.
> - **Global Base Path**: `/api/v1` (except `/actuator/*`, `/v3/api-docs`, `/scalar`).
> - **Global Envelopes**:
>   - Single / list objects: `SuccessResponse<T>` = `{ statusCode, message, timestamp, payload? }`
>   - Paginated lists: `PaginationResponse<List<T>>` = `{ statusCode, message, page (1-based), size, totalElements, totalPages, first, last, empty, hasNext, hasPrevious, timestamp, payload: T[] }`
>   - Empty mutations: HTTP `204 No Content` (empty body)
>   - Errors: `ErrorResponse` = `{ statusCode, message, error, details?: Record<string,string>, timestamp, path }`

### 1. Authentication & Current User (`UserProfileController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| Current user profile | `GET` | `/api/v1/users/me` | Req: none. Res: `200 SuccessResponse<UserResponse>` (`id, email, fullName, phoneNumber, avatarUrl, tier, role, active, ordersCount, wishlistCount, addressesCount, createdAt, updatedAt`) | Authenticated JWT (UUID principal) | Verified (Source) / Runtime: Unavailable | Authoritative source of `role` & `active`. Rejects inactive users (`401`). Fails `401` in `dev-basic` mode (non-UUID username). |
| Update own profile | `PUT` | `/api/v1/users/me` | Req: `UserProfileUpdateRequest` (`fullName <=120`, `phoneNumber <=30`, `avatarUrl <=2048`). Res: `200 SuccessResponse<UserResponse>` | Authenticated JWT | Verified (Source) / Runtime: Unavailable | Only updates profile fields; cannot alter `role`, `active`, or `tier`. |
| Login / Logout | — | *(No endpoints)* | N/A | N/A | Not Implemented (By Design) | Handled client-side via Supabase Auth SDK; backend is a stateless OAuth2 JWT resource server. |

### 2. Dashboard & Analytics (`AdminDashboardController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| Commerce summary | `GET` | `/api/v1/admin/dashboard/summary` | Query: `lowStockThreshold` (int, default `5`, `>=0`). Res: `200 SuccessResponse<AdminCommerceSummaryResponse>` (`totalOrders, paymentPendingOrders, paidOrders, cancelledOrders, refundedOrders, grossPaidRevenue, completedRefundAmount, pendingRefundRequests, approvedRefundRequests, lowStockVariantCount, lowStockThreshold, totalUsers`) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Usable as-is. No `activeCouriers`, no `%` deltas. COD revenue counted only on `DELIVERED`. |
| Sales analytics | `GET` | `/api/v1/admin/dashboard/analytics` | Query: `from` (`YYYY-MM-DD`), `to` (`YYYY-MM-DD`), `timezone` (default `Asia/Phnom_Penh`). Res: `200 SuccessResponse<AdminSalesAnalyticsResponse>` (`from, to, timezone, grossSales, completedRefundAmount, netSales, totalOrders, paidOrders, cancelledOrders, refundedOrders, averageOrderValue, orderStatusCounts, dailySales[]`) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Default range: 30 days (`to - 29d .. to`); max span `366` days (`400` if exceeded or `from > to`). `dailySales` is sparse (days with 0 orders omitted). |
| Top-selling products | `GET` | `/api/v1/admin/dashboard/top-products` | Query: `from`, `to`, `timezone` (`Asia/Phnom_Penh`), `limit` (default `10`, `1..50`). Res: `200 SuccessResponse<TopProductSalesResponse[]>` (`productId, title, brand, unitsSold, grossRevenue, orderCount`) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Usable for optional Phase 9E widget. |

### 3. Departments, Categories & Subcategories (`PublicTaxonomyController` & `AdminCatalogController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| List departments | `GET` | `/api/v1/catalog/departments` | Res: `200 SuccessResponse<DepartmentResponse[]>` (`id, slug, name, iconUrl, displayOrder`; `categories` omitted) | `permitAll` | Verified (Source) / Runtime: Unavailable | Ordered by `displayOrder ASC`. No combined tree endpoint exists. |
| List all categories | `GET` | `/api/v1/catalog/categories` | Res: `200 SuccessResponse<CategoryResponse[]>` (`id, slug, name, imageUrl, iconUrl, displayOrder`; `subcategories` & `departmentId` omitted) | `permitAll` | Verified (Source) / Runtime: Unavailable | Flat list omits parent `departmentId`. |
| Categories by department | `GET` | `/api/v1/catalog/departments/{departmentId}/categories` | Path: `departmentId` (UUID). Res: `200 SuccessResponse<CategoryResponse[]>` (`subcategories` omitted) | `permitAll` | Verified (Source) / Runtime: Unavailable | Required for client-side tree stitching. |
| Category detail | `GET` | `/api/v1/catalog/categories/{categoryId}` | Path: `categoryId` (UUID). Res: `200 SuccessResponse<CategoryResponse>` (includes `subcategories[]`) | `permitAll` | Verified (Source) / Runtime: Unavailable | Only endpoint returning nested `subcategories[]`. |
| List all subcategories | `GET` | `/api/v1/catalog/subcategories` | Res: `200 SuccessResponse<SubcategoryResponse[]>` (`id, slug, name, iconUrl`) | `permitAll` | Verified (Source) / Runtime: Unavailable | Flat list omits parent `categoryId`. |
| Subcategories by category | `GET` | `/api/v1/catalog/categories/{categoryId}/subcategories` | Path: `categoryId` (UUID). Res: `200 SuccessResponse<SubcategoryResponse[]>` | `permitAll` | Verified (Source) / Runtime: Unavailable | Required for client-side tree stitching. |
| Create department | `POST` | `/api/v1/admin/departments` | Body: `DepartmentRequest` (`name` req `<=100`, `slug? <=50`, `iconUrl?`). Res: `201 SuccessResponse<DepartmentResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Auto-generates slug if omitted; `409` on duplicate slug. |
| Update department | `PUT` | `/api/v1/admin/departments/{id}` | Path: `id` (UUID), Body: `DepartmentRequest`. Res: `200 SuccessResponse<DepartmentResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Slug only changes when explicitly provided & non-blank. |
| Delete department | `DELETE` | `/api/v1/admin/departments/{id}` | Path: `id` (UUID). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `409 Conflict` if department still has categories. |
| Reorder departments | `PATCH` | `/api/v1/admin/departments/reorder` | Body: `ReorderRequest` (`orderedIds: UUID[]`, `@NotEmpty`). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Usable as-is. |
| Create category | `POST` | `/api/v1/admin/categories` | Body: `CategoryRequest` (`departmentId` UUID req, `name` req `<=100`, `slug? <=100`, `imageUrl?`, `iconUrl?`). Res: `201 SuccessResponse<CategoryResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `404` missing dept; `409` duplicate slug in department. |
| Update category | `PUT` | `/api/v1/admin/categories/{id}` | Path: `id` (UUID), Body: `CategoryRequest`. Res: `200 SuccessResponse<CategoryResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Can move across departments. |
| Delete category | `DELETE` | `/api/v1/admin/categories/{id}` | Path: `id` (UUID). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `409 Conflict` if category still has subcategories. |
| Reorder categories | `PATCH` | `/api/v1/admin/categories/reorder/{departmentId}` | Path: `departmentId` (UUID), Body: `ReorderRequest`. Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Usable as-is. |
| Create subcategory | `POST` | `/api/v1/admin/subcategories` | Body: `SubcategoryRequest` (`categoryId` UUID req, `name` req `<=100`, `slug? <=100`, `iconUrl?`). Res: `201 SuccessResponse<SubcategoryResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `404` missing category; `409` duplicate slug in category. |
| Update subcategory | `PUT` | `/api/v1/admin/subcategories/{id}` | Path: `id` (UUID), Body: `SubcategoryRequest`. Res: `200 SuccessResponse<SubcategoryResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Re-validates slug uniqueness in target category. |
| Delete subcategory | `DELETE` | `/api/v1/admin/subcategories/{id}` | Path: `id` (UUID). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `409 Conflict` if any product references subcategory. |

### 4. Products, Variants, Images & Inventory (`AdminProductController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| List products (admin) | `GET` | `/api/v1/admin/products` | Query: `searchTerm`, `departmentId`, `categoryId`, `subcategoryId`, `isNew`, `isFeatured`, `active`, `minPrice>=0`, `maxPrice>=0`, `sizes[]`, `page` (0-based), `size` (def `20`), `sort` (def `createdAt,desc`). Res: `200 PaginationResponse<ProductResponse[]>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | **Omits `variants`** (null/excluded) and **omits `isActive`**. `id` is `Integer` (`uuidId` is `UUID`). `images` is `ProductImageResponse[]`. |
| Get product detail | `GET` | `/api/v1/admin/products/{id}` | Path: `id` (`Integer`). Res: `200 SuccessResponse<ProductResponse>` (with `variants[]`, `images[]`, `subcategory`) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Returns all non-deleted variants; `ProductResponse` still omits `isActive`. |
| Create product | `POST` | `/api/v1/admin/products` | `multipart/form-data` (`@ModelAttribute ProductMultipartRequest`): field `product` (JSON string → `ProductRequest` via `StringToProductRequestConverter`), files `images` (`MultipartFile[]`, optional). Res: `201 SuccessResponse<ProductResponse>` (detail) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Required in `ProductRequest`: `subcategoryId`, `title <=255`, `brand <=100`, `originalPrice >=0.01`, `discountPercent 0..100`. `basePrice` computed server-side. Variants optional (`colorHex` matches `^#[0-9A-Fa-f]{6}$`, `stockQuantity >=0`). Image upload fails if storage keys unconfigured. |
| Update product | `PUT` | `/api/v1/admin/products/{id}` | Path: `id` (`Integer`), Body: JSON `ProductRequest`. Res: `200 SuccessResponse<ProductResponse>` (**omits `variants`**) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | **Ignores `variants`** (`ProductMapper.updateEntity` ignores `variants` & `images`). Variants/images must use dedicated endpoints. |
| Toggle product status | `PATCH` | `/api/v1/admin/products/{id}/status` | Path: `id` (`Integer`), Query: `isActive` (`boolean`, req). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Usable as-is. |
| Soft-delete product | `DELETE` | `/api/v1/admin/products/{id}` | Path: `id` (`Integer`). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Sets `deletedAt = now()`. |
| Add product images | `POST` | `/api/v1/admin/products/{productId}/images` | `multipart/form-data`, `@RequestPart("images") List<MultipartFile>`. Res: `201 SuccessResponse<ProductImageResponse[]>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Requires backend Supabase Storage credentials (`catalog-media`). |
| Remove product image | `DELETE` | `/api/v1/admin/products/images/{id}` | Path: `id` (`UUID`). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Deletes from Supabase Storage and DB, then normalizes `displayOrder`. |
| Reorder product images | `PATCH` | `/api/v1/admin/products/{productId}/images/reorder` | Path: `productId` (`Integer`), Body: `ReorderRequest` (`orderedIds: UUID[]`). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Usable as-is. |
| Add variant | `POST` | `/api/v1/admin/products/{productId}/variants` | Path: `productId` (`Integer`), Body: `ProductVariantRequest` (`sku <=64`, `colorName <=50`, `colorHex ^#[0-9A-Fa-f]{6}$`, `size <=20`, `stockQuantity >=0`, `priceOverride? >=0.01`). Res: `201 SuccessResponse<ProductVariantResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Rejects inactive/deleted product (`409`), duplicate SKU (`409`), or duplicate `(productId, colorName, size)` (`409`). |
| Update variant | `PUT` | `/api/v1/admin/products/variants/{id}` | Path: `id` (`UUID`), Body: `UpdateProductVariantRequest` (same fields as create **minus `stockQuantity`**). Res: `200 SuccessResponse<ProductVariantResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Does not modify stock; rejects inactive/deleted product (`409`). |
| Adjust variant stock | `PATCH` | `/api/v1/admin/products/variants/{variantId}/stock` | Path: `variantId` (`UUID`), Body: `StockAdjustmentRequest` (`{ quantity: Integer }` **signed delta `+=`**). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | **Critical**: delta math (`current + quantity`). `400` if resulting stock `< 0`; `409` if product inactive/deleted. |
| Soft-delete variant | `DELETE` | `/api/v1/admin/products/variants/{id}` | Path: `id` (`UUID`). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Sets `isActive=false`, `deletedAt=now()`; `409` if parent product inactive/deleted. |

### 5. Orders & Status Transitions (`AdminOrderController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| List orders | `GET` | `/api/v1/admin/orders` | Query: `status`, `customerId` (UUID), `orderNumber` (partial match), `createdFrom` (ISO-8601 Instant), `createdTo` (ISO-8601 Instant), `page`, `size` (def `20`), `sort` (def `createdAt,desc`). Res: `200 PaginationResponse<OrderSummaryResponse[]>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `OrderSummaryResponse` has `orderId, orderNumber, customerId, status, itemCount, totalAmount, currency, paymentMethod, estimatedShipDate, createdAt, updatedAt` (no `items`, `customerName`, or `deliveryAddress`). |
| Order detail | `GET` | `/api/v1/admin/orders/{orderId}` | Path: `orderId` (UUID). Res: `200 SuccessResponse<OrderDetailResponse>` (`shippingAddress`, `items[]`, `statusHistory[]`, `subtotal`, `shippingFee`, `discountAmount`, `totalAmount`, `paymentMethod`, `paymentTransactionId`, `refundWindowDays`, `refundEligibleUntil`, etc.) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Required when opening order drawer. |
| Mark processing | `POST` | `/api/v1/admin/orders/{orderId}/process` | Body (optional): `OrderActionNoteRequest` (`note? <=500`). Res: `200 SuccessResponse<OrderDetailResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `PAID -> PROCESSING` (`409` otherwise). Requires UUID actor (`CurrentUserService`). |
| Ready for pickup | `POST` | `/api/v1/admin/orders/{orderId}/ready-for-pickup` | Body (optional): `{ note? }`. Res: `200 SuccessResponse<OrderDetailResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `PROCESSING -> READY_FOR_PICKUP`. |
| Dispatch order | `POST` | `/api/v1/admin/orders/{orderId}/dispatch` | Body (optional): `{ note? }`. Res: `200 SuccessResponse<OrderDetailResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `READY_FOR_PICKUP -> DISPATCHED`. Sets `dispatchedAt`. Does not assign a courier. |
| Out for delivery | `POST` | `/api/v1/admin/orders/{orderId}/out-for-delivery` | Body (optional): `{ note? }`. Res: `200 SuccessResponse<OrderDetailResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `DISPATCHED -> OUT_FOR_DELIVERY`. |
| Mark delivered | `POST` | `/api/v1/admin/orders/{orderId}/deliver` | Body (optional): `{ note? }`. Res: `200 SuccessResponse<OrderDetailResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `OUT_FOR_DELIVERY -> DELIVERED`. Sets `deliveredAt`; **auto-settles COD payment as `PAID`** (`COD-<orderNumber>`). |
| Cancel order | `POST` | `/api/v1/admin/orders/{orderId}/cancel` | Body (optional): `{ note? }`. Res: `200 SuccessResponse<OrderDetailResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Allowed from `PAYMENT_PENDING, PAID, PROCESSING, READY_FOR_PICKUP`. Releases reservations / restocks unshipped COD / releases promo usage / cancels pending payments. |
| Direct refund order | `POST` | `/api/v1/admin/orders/{orderId}/refund` | Body (optional): `{ note? }`. Res: `200 SuccessResponse<OrderDetailResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Allowed from `PAID, PROCESSING, READY_FOR_PICKUP, DELIVERED`. **COD strictly prohibited before `DELIVERED`** (`409 Conflict`). Restocks unshipped items & creates/completes `RefundRequest`. |

### 6. Payments & Refunds (`AdminPaymentController` & `AdminRefundController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| List payments | `GET` | `/api/v1/admin/payments` | Query: `status` (`PaymentStatus`), `orderId`, `orderNumber`, `currency`, `createdFrom`, `createdTo`, `page`, `size` (def `20`), `sort` (def `createdAt,desc`). Res: `200 PaginationResponse<AdminPaymentSummaryResponse[]>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Optional Phase 9A. |
| Payment detail | `GET` | `/api/v1/admin/payments/{orderId}` | Path: `orderId` (UUID). Res: `200 SuccessResponse<AdminPaymentDetailResponse>` (includes `statusHistory[]`, `redactedProviderMetadata`) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Optional Phase 9A. |
| Reconcile KHQR payment | `POST` | `/api/v1/admin/payments/{orderId}/reconcile` | Path: `orderId` (UUID). Res: `200 SuccessResponse<AdminPaymentDetailResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Only for `BAKONG_KHQR` orders (`400` for COD). Returns `503 PAYMENT_PROVIDER_ERROR` (with optional `Retry-After`) if `BAKONG_API_TOKEN` blank or Bakong unreachable; `409` on verification mismatch. |
| List refunds | `GET` | `/api/v1/admin/refunds` | Query: `status` (`REQUESTED\|APPROVED\|REJECTED\|COMPLETED`), `orderId`, `customerId`, `orderNumber`, `page`, `size` (def `20`), `sort` (def `createdAt,desc`). Res: `200 PaginationResponse<RefundResponse[]>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Optional Phase 9B. |
| Refund detail | `GET` | `/api/v1/admin/refunds/{refundId}` | Path: `refundId` (UUID). Res: `200 SuccessResponse<RefundResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Optional Phase 9B. |
| Approve refund | `POST` | `/api/v1/admin/refunds/{refundId}/approve` | Body (optional): `AdminRefundReviewRequest` (`note? <=1000`). Res: `200 SuccessResponse<RefundResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Only `REQUESTED -> APPROVED` (`409` otherwise). Requires UUID actor. |
| Reject refund | `POST` | `/api/v1/admin/refunds/{refundId}/reject` | Body: `AdminRefundRejectRequest` (`note` `@NotBlank <=1000`). Res: `200 SuccessResponse<RefundResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Allowed from `REQUESTED` or `APPROVED`. |
| Complete refund | `POST` | `/api/v1/admin/refunds/{refundId}/complete` | Body: `CompleteRefundRequest` (`payoutReference` `@NotBlank <=128`, `restockInventory?`, `note? <=1000`). Res: `200 SuccessResponse<RefundResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Only `APPROVED -> COMPLETED` (idempotent on same `payoutReference`); transitions order to `REFUNDED`, marks payment `REFUNDED`, optionally restocks. |

### 7. Customers / Users (`AdminUserController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| List users | `GET` | `/api/v1/admin/users` | Query: `searchTerm` (matches email or fullName), `role` (`ROLE_CUSTOMER\|ROLE_ADMIN\|ROLE_COURIER\|ROLE_STAFF`), `active` (`Boolean`), `page`, `size` (def `20`), `sort` (def `createdAt,desc`). Res: `200 PaginationResponse<UserResponse[]>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `ordersCount`, `wishlistCount`, `addressesCount` are `null` in admin list/detail (only enriched on `/users/me`). No `lifetimeSpend`. |
| Get user detail | `GET` | `/api/v1/admin/users/{userId}` | Path: `userId` (UUID). Res: `200 SuccessResponse<UserResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Does not return `recentOrders[]`; query `GET /api/v1/admin/orders?customerId={userId}`. |
| Update user role | `PATCH` | `/api/v1/admin/users/{userId}/role` | Body: `AdminUserRoleUpdateRequest` (`role` req, `reason? <=255`). Res: `200 SuccessResponse<UserResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Blocks self-demotion (`400`). Requires UUID actor. Optional Phase 9E. |
| Update user status | `PATCH` | `/api/v1/admin/users/{userId}/status` | Body: `AdminUserStatusUpdateRequest` (`active` req, `reason? <=255`). Res: `200 SuccessResponse<UserResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Blocks self-deactivation (`400`). Requires UUID actor. Optional Phase 9E. |

### 8. Promotions (`AdminPromotionController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| List promotions | `GET` | `/api/v1/admin/promotions` | Query: `code` (partial match), `isActive`, `discountType` (`PERCENTAGE\|FIXED_AMOUNT`), `page`, `size` (def `20`), `sort` (def `code,asc`). Res: `200 PaginationResponse<PromotionResponse[]>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Response fields: `id, code, discountType, discountValue, minOrderAmount, maxDiscountAmount, maxUsage, maxUsagePerUser, timesUsed, startsAt, expiresAt, isActive` (no `description`, no `createdAt`). |
| Get promotion | `GET` | `/api/v1/admin/promotions/{promotionId}` | Path: `promotionId` (UUID). Res: `200 SuccessResponse<PromotionResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Usable as-is. |
| Create promotion | `POST` | `/api/v1/admin/promotions` | Body: `PromotionRequest` (`code` req `<=50`, `discountType` req, `discountValue >=0.01`, `minOrderAmount? >=0`, `maxDiscountAmount? >=0.01`, `maxUsage? >=1`, `maxUsagePerUser? >=1`, `startsAt?`, `expiresAt?`, `isActive?`). Res: `201 SuccessResponse<PromotionResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Uppercases `code`; `400` if `PERCENTAGE > 100` or `startsAt >= expiresAt`; `409` on duplicate code. |
| Update promotion | `PUT` | `/api/v1/admin/promotions/{promotionId}` | Path: `promotionId` (UUID), Body: `PromotionRequest`. Res: `200 SuccessResponse<PromotionResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Same validation rules as create. |
| Toggle promotion status | `PATCH` | `/api/v1/admin/promotions/{promotionId}/status` | Query: `isActive` (`boolean`, req). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Does not return updated entity body. |
| Delete promotion | `DELETE` | `/api/v1/admin/promotions/{promotionId}` | Path: `promotionId` (UUID). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `409 Conflict` if `timesUsed > 0` or usage history exists. |

### 9. Reviews (`AdminReviewController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| List reviews | `GET` | `/api/v1/admin/reviews` | Query: `productId` (`Integer`), `userId` (`UUID`), `minRating` (`BigDecimal`), `maxRating` (`BigDecimal`), `page`, `size` (def `20`), `sort` (def `createdAt,desc`). Res: `200 PaginationResponse<ReviewResponse[]>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `ReviewResponse`: `id, productId, productTitle, userId, reviewerName, rating, title, comment, verifiedPurchase, createdAt, updatedAt`. No `status` field. `400` if `minRating > maxRating`. |
| Delete review | `DELETE` | `/api/v1/admin/reviews/{reviewId}` | Path: `reviewId` (UUID). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Permanently deletes review and recalculates product `rating` and `reviewCount`. No approve/flag moderation endpoint exists. |

### 10. Settings (`AdminStoreSettingsController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| Get store settings | `GET` | `/api/v1/admin/settings` | Res: `200 SuccessResponse<AdminStoreSettingsResponse>` (`id, storeName, supportEmail, supportPhone, currency, exchangeRateKhr, vatNumber, autoAssignCouriers, bakongKhqrEnabled, cashOnDeliveryEnabled, defaultPaymentMethod, availablePaymentMethods[], updatedAt`) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Usable as-is. No `timezone`, `address`, or `deliveryRadiusKm`. |
| Update store settings | `PUT` | `/api/v1/admin/settings` | Body: `UpdateStoreSettingsRequest` (`storeName <=100`, `supportEmail` valid email `<=150`, `supportPhone <=30`, `currency ^(USD\|KHR)$`, `exchangeRateKhr 1.00..999999.99`, `vatNumber? <=50`, `autoAssignCouriers` `@NotNull`, optional `bakongKhqrEnabled`, `cashOnDeliveryEnabled`, `defaultPaymentMethod`). Res: `200 SuccessResponse<AdminStoreSettingsResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | All 6 core fields required (`400 VALIDATION_ERROR` if omitted). |
| Update payment methods | `PATCH` | `/api/v1/admin/settings/payment-methods` | Body: `UpdatePaymentMethodsRequest` (`bakongKhqrEnabled` req, `cashOnDeliveryEnabled` req, `defaultPaymentMethod` req). Res: `200 SuccessResponse<AdminStoreSettingsResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `400` if both disabled or if `defaultPaymentMethod` is disabled/invalid (`BAKONG_KHQR` or `CASH_ON_DELIVERY`). |

### 11. Banners & Product/Variant Trash/Restore (`AdminBannerController` & `AdminProductController`)
| Feature | Method | Endpoint | Request/Response | Auth | Status | Notes |
|---|---|---|---|---|---|---|
| List banners | `GET` | `/api/v1/admin/banners` | Res: `200 SuccessResponse<BannerResponse[]>` (`id, title, subtitle, imageUrl, linkType, linkTarget, displayOrder, isActive, startsAt, expiresAt`) | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Ordered by `displayOrder ASC, id ASC`. Optional Phase 9C. |
| Get / Create / Update banner | `GET`/`POST`/`PUT` | `/api/v1/admin/banners[/{bannerId}]` | Body: `BannerRequest` (`title <=255`, `subtitle? <=1000`, `imageUrl ^https?://.+`, `linkType? <=30`, `linkTarget? <=255`, `displayOrder? >=0`, `isActive?`, `startsAt?`, `expiresAt?`). Res: `200`/`201 SuccessResponse<BannerResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | `400` if `startsAt >= expiresAt`. |
| Banner status / reorder / delete | `PATCH`/`DELETE` | `/api/v1/admin/banners/{id}/status?isActive=`, `/banners/reorder`, `/banners/{id}` | Reorder body: `BannerReorderRequest` (`orderedIds: UUID[]`, `@NotEmpty`). Res: `204 No Content` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Reorder rejects duplicates (`400`) and unknown IDs (`404`). |
| Deleted products trash | `GET`/`PATCH`/`DELETE` | `/api/v1/admin/products/deleted`, `/{id}/restore`, `/{id}/permanent`, `DELETE /products/deleted` | Filter: `AdminDeletedProductFilterRequest` (`searchTerm, departmentId, categoryId, subcategoryId, minPrice, maxPrice, deletedFrom, deletedTo`, `Pageable` def `deletedAt,desc`). Res: `PaginationResponse<AdminDeletedProductResponse[]>` / `204` / `SuccessResponse<DeletedCountResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Optional Phase 9D. Hard delete removes DB rows first then deletes storage images (`503` if storage delete fails). |
| Deleted variants trash | `GET`/`PATCH`/`DELETE` | `/api/v1/admin/products/variants/deleted`, `/{id}/restore`, `/{id}/permanent`, `DELETE /variants/deleted` | Query: `searchTerm`, `Pageable` def `deletedAt,desc`. Res: `PaginationResponse<ProductVariantResponse[]>` / `204` / `SuccessResponse<DeletedCountResponse>` | `ROLE_ADMIN` | Verified (Source) / Runtime: Unavailable | Restore requires active, non-deleted parent product (`409` otherwise). |

### Authentication, Envelopes, Pagination & Image Upload Verification Summary

#### Authentication & CORS Verification (Source-Verified)
- **Supabase JWT Flow**: In `supabase-jwt` mode (`application-supabase.properties`), Spring Security validates `ES256` JWTs against `${SUPABASE_JWKS_URI}` and `${SUPABASE_ISSUER_URI}`. `SupabaseJwtAuthenticationConverter` calls `UserProvisioningServiceImpl.resolveOrProvisionFromJwt(jwt)`.
- **Role Authority Mismatch**: `UserProvisioningServiceImpl` explicitly comments *"Privilege fields are server-controlled; never read role, active status, or tier from JWT claims."* First-login auto-provisioning always assigns `Role.ROLE_CUSTOMER`, `active = true`, `tier = "Member"`. Existing users are checked via `verifyActive(user)` (throws `DisabledException` → `401` if `is_active = false`). **Any role stored in Supabase `app_metadata.role` is completely ignored by the backend.**
- **UUID Principal Requirement**: `CurrentUserService.getUserId()` parses `authentication.getName()` as a `UUID` and throws `401 UnauthorizedException` if not a valid UUID. In `dev-basic` mode (`DevUserConfig.java`), in-memory username is `"admin"`, so `/api/v1/users/me`, order transitions, refund actions, and user role/status mutations all fail with `401`.
- **CORS (`CorsConfig.java` + `application.properties`)**:
  - Mapped to `/api/**`; methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`; allowed headers `Authorization, Origin, Content-Type, Accept, X-Request-ID, Idempotency-Key`; exposed headers `Location, X-Request-ID`; `allowCredentials = false`; `maxAge = 3600`.
  - `application.properties` line 34 currently has an **uncommitted working-tree edit** adding `http://localhost:4200` to the default fallback (`${APP_CORS_ALLOWED_ORIGINS:http://localhost:5173,http://localhost:3000,http://localhost:9000,http://localhost:4200}`). `CorsConfig.java` line 16 annotation fallback still omits `4200`. Runtime preflight verification is **Blocked** until the backend is running.

#### Response Envelopes, Pagination & Error Structure (Source-Verified)
- **Success Envelope (`SuccessResponse<T>`)**: `{ statusCode: number, message: string, timestamp: string, payload?: T }` (`payload` omitted when null via `@JsonInclude(NON_NULL)`).
- **Pagination Envelope (`PaginationResponse<List<T>>`)**: Request `?page=` is **0-based** (Spring Data `Pageable`), `?size=` defaults to `20`, `?sort=field,asc|desc` is standard Spring `Sort`. Response `page` is **1-based** (`ApiResponseUtil.java:46` sets `.page(page.getNumber() + 1)`), items are in `payload: T[]` (not `content`).
- **HTTP `204 No Content`**: Returned by product/promotion/banner status toggles, all `DELETE` endpoints (except `clearDeleted*`), all `reorder` endpoints, and `PATCH /api/v1/admin/products/variants/{variantId}/stock`.
- **Error Envelope (`ErrorResponse` + Security Handlers)**: `{ statusCode, message, error, details?: Record<string, string>, timestamp, path }`.
  - `GlobalExceptionHandler` produces `400` (`VALIDATION_ERROR` with `details` field map, `BAD_REQUEST`), `401` (`UNAUTHORIZED`), `403` (`ACCESS_DENIED`), `404` (`NOT_FOUND`), `405` (`METHOD_NOT_ALLOWED`), `409` (`CONFLICT`), `413` (`PAYLOAD_TOO_LARGE`), `415` (`UNSUPPORTED_MEDIA_TYPE`), `429` (`TOO_MANY_REQUESTS`), `500` (`INTERNAL_SERVER_ERROR`), `503` (`STORAGE_ERROR`, `PAYMENT_PROVIDER_ERROR` + optional `Retry-After` header).
  - Security filter-chain `401`/`403` (`AuthenticationEntryPointHandler`, `CustomAccessDeniedHandler`) return the same keys with `error: "Unauthorized"` / `"Forbidden"` and `details: {}`.
  - `RequestIdFilter` echoes or generates `X-Request-ID` on every response (exposed via CORS).

#### Image Upload Verification (Source-Verified)
- **Current Frontend (`ImageUploadComponent`)**: Converts selected image to WebP in browser canvas and uploads **directly to Supabase Storage** bucket `product-images` (`supabase.storage.from('product-images').upload(...)`), returning a public URL string. Allowed MIME list includes `image/gif` and `image/svg+xml`.
- **Actual Backend (`AdminProductController` + `SupabaseStorageService`)**:
  - Product creation: `POST /api/v1/admin/products` (`multipart/form-data`), fields: `product` (JSON string converted by `StringToProductRequestConverter`) + `images` (`List<MultipartFile>`).
  - Additional images: `POST /api/v1/admin/products/{productId}/images` (`multipart/form-data`), `@RequestPart("images") List<MultipartFile>`.
  - Formats validated by **magic bytes** (not MIME header): `image/jpeg`, `image/png`, `image/webp` only (GIF/SVG rejected with `400`).
  - Limits: `5 MB` per file (`spring.servlet.multipart.max-file-size=5MB` and `supabase.max-image-size-bytes=5242880`), `45 MB` max request (`spring.servlet.multipart.max-request-size=45MB`). `supabase.max-product-images=8` is configured in properties (not enforced in `ProductServiceImpl`).
  - Returns uploaded URLs as `ProductImageResponse` (`{ id, imageUrl, displayOrder }`) inside `ProductResponse.images` or `SuccessResponse<ProductImageResponse[]>`, pointing to `{supabase.url}/storage/v1/object/public/catalog-media/products/{product.uuidId}/{uuid}.{ext}`.
  - **Storage Credentials Blocker**: Backend requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (bound only in `application-supabase.properties`) plus bucket `catalog-media`. Neither `.env` nor `supabase` profile runtime is active locally, so live upload testing is **Blocked**. **Never place `SUPABASE_SERVICE_ROLE_KEY` in Angular code.**

---

## D. Frontend / Backend Mismatches

| # | Area | Current Frontend Expectation | Actual Backend Behavior | Impact | Recommended Frontend-Only Adaptation |
|---|---|---|---|---|---|
| M1 | **Response Envelopes** | All 9 API services expect raw unwrapped JSON objects/arrays (`T`, `T[]`, `PagedResponse<T>`). | Wraps all JSON bodies in `SuccessResponse<T>` or `PaginationResponse<T[]>`; some mutations return `204` empty body. | Runtime type errors / `undefined` data on every live request. | Implement strict Phase 1 type guards (`isBackendSuccessResponse`, `isBackendPaginationResponse`), unwrappers, and `204` handlers in `src/app/core/http/api-adapter.ts`. |
| M2 | **Pagination Shape & Indexing** | Expects Spring `Page<T>` (`content`, 0-based `number`); `DataTableComponent` paginates client-side only. | Returns `payload[]` and **1-based** `page` (`page.getNumber() + 1`), while query `?page=` is **0-based**. | Off-by-one page indicators and empty tables. | Normalize `payload -> content` and `Math.max(0, page - 1) -> number`; send 0-based `?page=`; add server-side pagination support. |
| M3 | **Error Normalization** | `errorInterceptor` only reacts to `401`/`403` and re-throws raw `HttpErrorResponse`; forms never bind `details`. | Returns structured `ErrorResponse` (`statusCode, message, error, details, timestamp, path`) + `X-Request-ID` / `Retry-After`. | Poor UX; validation errors hidden; duplicate `401` redirects on parallel calls. | Normalize into typed `ApiError`, deduplicate `401`/`403` navigation, and map `details` onto Angular `FormControl`s (`applyFieldErrorsToForm`). |
| M4 | **Auth Role Source & Session Lifecycle** | `AuthService` & `LoginPage` check Supabase `app_metadata.role`; `onAuthStateChange` ignores `null` sessions; `authInterceptor` injects `AuthService` directly. | Backend ignores JWT role claims; enforces `public.users.role` and `active` via `/api/v1/users/me`. | False admin grants or false denials; stale session/cache after logout/account switch; circular DI (`NG0200`) if `AuthService` uses `HttpClient`. | Introduce `AuthTokenProvider` (zero `HttpClient` dep), fetch deduplicated `/api/v1/users/me`, clear session/profile/`QueryClient` on null session or user switch. |
| M5 | **Dashboard Endpoints & Metrics** | Calls `/admin/analytics/summary` & `/revenue?range=30d`; expects `activeCouriers`, `*ChangePercent`, secondary category line (`0.42x`), hardcoded KPI subtexts. | `GET /admin/dashboard/summary?lowStockThreshold=5` & `/analytics?from=&to=&timezone=`; sparse `dailySales`; no `activeCouriers` or `%` deltas. | `404` on current endpoints; fabricated metrics if left unchanged. | Point to `/admin/dashboard/*`, translate `7d`/`30d`/`90d` to `from`/`to`, zero-fill sparse dates, replace "Active Fleet" with `totalUsers` or `pendingRefundRequests`, remove fake series/subtexts. |
| M6 | **Taxonomy Endpoints & Tree** | Calls `GET /admin/taxonomy/tree`, `POST /admin/taxonomy/categories` (`{ deptId, name }`), `/subcategories` (`{ catId, name }`). | Public reads under `/api/v1/catalog/*` (no tree endpoint; flat lists omit parent FKs); admin writes under `/api/v1/admin/{departments,categories,subcategories}` (`departmentId`, `categoryId`). | `404` on all taxonomy requests; silent fallback to `INITIAL_MOCK_TAXONOMY`. | Compose cached 3-tier tree from `/catalog/departments` → `/departments/{id}/categories` → `/categories/{id}/subcategories` stitching parent IDs; wire CRUD to `/admin/*`; remove mock fallback. |
| M7 | **Products List, IDs & Create/Edit** | `GET /admin/products?category=&search=` expects `id: string`, `images: string[]`, `variants[]`; `POST` sends JSON; `PUT` sends `variants`; direct Supabase upload to `product-images`. | `GET /admin/products?searchTerm=&departmentId=&categoryId=&subcategoryId=&active=` has `id: number`, `images: ProductImageResponse[]`, **omits `variants` and `isActive`**. `POST` is `multipart/form-data` (`product` JSON string + `images`). `PUT` ignores `variants`. | Crashes on `row.variants.length`; `415 Unsupported Media Type` on JSON create; broken direct upload to non-existent bucket. | Split `ProductSummary` vs `ProductDetail`; load `getById` on drawer open; send `FormData` on create; use variant/image sub-endpoints on edit; emit raw `File`s from `ImageUploadComponent`. |
| M8 | **Inventory & Stock Adjustment** | `InventoryPage` flattens `GET /admin/products` `variants`; `CatalogApi` sends `PATCH /admin/variants/{id}/stock` `{ stockQuantity: absolute }` expecting `ProductVariant`. | No global variant list endpoint. `PATCH /api/v1/admin/products/variants/{variantId}/stock` takes `{ quantity: delta }` (`+=`) and returns `204`. | `404` on wrong path; severe stock corruption if absolute value sent as delta; `null` response crash. | Paginate products + bounded-concurrency `getById` hydration with `AbortSignal` & cache; distinguish page-scoped vs global (`summary.lowStockVariantCount`) KPIs; send signed deltas with per-variant lock. |
| M9 | **Orders List, Transitions & COD Rules** | `POST /admin/orders/{id}/transition` `{ to }`; expects `items`, `customerName`, `deliveryAddress` on list rows; calls `/courier-suggestions` & `/assign-courier`; offers `PAID -> REFUNDED` regardless of payment method. | Dedicated `/process`, `/ready-for-pickup`, `/dispatch`, `/out-for-delivery`, `/deliver`, `/cancel`, `/refund` with optional `{ note }`; list returns `OrderSummaryResponse`; COD refund forbidden before `DELIVERED` (`409`); payment verify via `/admin/payments/{orderId}/reconcile`. | `404` on `/transition` & courier routes; empty drawer fields; `409` on premature COD refund. | Split `OrderSummary` vs `OrderDetail`; load `getById` on drawer open; map transitions to dedicated endpoints; guard COD refund before `DELIVERED`; call `/dispatch` directly without courier modal. |
| M10 | **Customers / Users** | Calls `/admin/customers` & `/{id}`; expects `totalOrders`, `lifetimeSpend`, `recentOrders[]`; drills down to `/orders?search=<name>`. | `GET /api/v1/admin/users?searchTerm=&role=&active=` & `/{userId}`; `ordersCount` is `null`, no `lifetimeSpend`, no `recentOrders[]`; `/admin/orders` filters by `customerId` (UUID), not name. | `404` on `/admin/customers`; broken LTV/order metrics and broken order drill-down. | Call `/admin/users?role=ROLE_CUSTOMER`; display verified `UserResponse` fields; fetch `GET /admin/orders?customerId={id}` in drawer and drill down via `?customerId=`. |
| M11 | **Promotions** | Expects raw `Promotion[]`, `PATCH /{id}/toggle` returning entity, fields `startDate/endDate/usageLimit/description`. | `PaginationResponse<PromotionResponse[]>`; fields `startsAt/expiresAt/maxUsage/maxUsagePerUser/timesUsed`; toggle is `PATCH /{id}/status?isActive=` (`204`); `DELETE` returns `409` if used. | `404` on `/toggle`; field mismatch on create/render; unhandled `409` on delete. | Unwrap pagination; align DTO fields; use `PATCH /{id}/status?isActive=`; disable delete when `timesUsed > 0` and handle `409`; remove mock fallback. |
| M12 | **Reviews** | Expects raw `ProductReview[]`, `?status=`, `customerName`, `PATCH /{id}/status` moderation. | `PaginationResponse<ReviewResponse[]>`; filters `productId, userId, minRating, maxRating`; field `reviewerName`; no `status`; only `DELETE /{reviewId}` (`204`). | `404` on moderation `PATCH`; silent fallback to `INITIAL_MOCK_REVIEWS`. | Unwrap pagination; map `reviewerName`; replace status tabs with rating filters and permanent confirmed delete. |
| M13 | **Settings** | Calls `GET/PUT /admin/settings/profile` (`contactEmail, timezone, address, deliveryRadiusKm`) + `/api-keys*` + `/webhooks*`. | `GET/PUT /api/v1/admin/settings` (`storeName, supportEmail, supportPhone, currency, exchangeRateKhr, vatNumber?, autoAssignCouriers`, payment toggles) + `PATCH /payment-methods`. No `/profile`, `/api-keys`, or `/webhooks`. | `404` on `/profile`, `/api-keys`, `/webhooks`; `400` if required fields (`exchangeRateKhr`, `autoAssignCouriers`) omitted. | Switch to `/admin/settings` + `/payment-methods`, align validators, and gate API Keys & Webhooks behind feature flags. |

---

## E. External Prerequisites (Backend-Owner / Infrastructure Action Required)

No changes below were made during Phase 0; all require external owner or environment action:

1. **Start Local / Target Spring Boot Backend (`http://localhost:8080`)**: Currently not running. Required to complete Phase 0 live runtime checks and Phase 2+ integration testing.
2. **Persist CORS Configuration & Whitelist Production Origin**:
   - Commit or externalize via `APP_CORS_ALLOWED_ORIGINS` the inclusion of `http://localhost:4200` (currently an uncommitted edit in `backend/src/main/resources/application.properties`; `CorsConfig.java` fallback annotation still lacks `4200`).
   - Supply and whitelist the staging/production Admin Portal HTTPS origin(s) in `APP_CORS_ALLOWED_ORIGINS` before Phase 11 Stage 3.
3. **Run Backend in `supabase-jwt` Security Mode**:
   - Default `application.properties` and `application-local.properties` use `app.security.mode=dev-basic`, which breaks UUID-based admin endpoints (`/users/me`, orders, refunds, user mutations).
   - Backend must run with `--spring.profiles.active=supabase` (or `APP_SECURITY_MODE=supabase-jwt` + valid `SUPABASE_PROJECT_REF` / `SUPABASE_JWKS_URI` / `SUPABASE_ISSUER_URI` configured for `ES256`).
4. **Provision Authorized Supabase Test Accounts & DB Roles**:
   - Create/confirm a test admin account in Supabase Auth and seed/promote the matching UUID row in `public.users` with `role = 'ROLE_ADMIN'` and `is_active = TRUE`.
   - Confirm a non-admin (`ROLE_CUSTOMER`) account for RBAC negative testing (`200` on `/users/me`, `403` on `/api/v1/admin/**`).
5. **Supply Frontend Public Environment Configuration**:
   - Provide target `apiBaseUrl`, `supabaseUrl`, and **public** `supabaseAnonKey` (never a Service Role Key) for local development and production builds.
6. **Configure Backend Supabase Storage (`catalog-media`)**:
   - Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the backend runtime environment and ensure bucket `catalog-media` exists with public read access (otherwise product image uploads fail with `503 STORAGE_ERROR` or `400`/`500`).
7. **Configure Bakong KHQR Open API Token (Optional / For Live KHQR Reconcile)**:
   - Set `BAKONG_API_TOKEN` in the backend environment if live `POST /api/v1/admin/payments/{orderId}/reconcile` testing is required; otherwise backend returns `503 PAYMENT_PROVIDER_ERROR`.

---

## F. Unsupported Features

Confirmed absent from `ecommerce-MA-backend/backend/src/main/java` (`[Unsupported]`):

| Feature | Frontend Location | Backend Reality | Recommended Frontend Treatment |
|---|---|---|---|
| **Couriers Management** | `CouriersPage`, `CouriersApi` (`/admin/couriers*`) | `modules/delivery` contains only `package-info.java`; `courier_profiles` exists in SQL only. | Gate behind `featureFlags.couriersEnabled = false`; hide from sidebar/command palette; render deferred notice on direct route access (no 404 requests). |
| **Live Dispatch Map & GPS Telemetry** | `DispatchMapPage`, `FleetTrackingMapComponent`, `FleetRealtimeService` (`fleet:telemetry`) | No delivery endpoints; Supabase Realtime RLS only defines `tracking:order:<order_id>`, not `fleet:telemetry`; `delivery_tracking_logs` is SQL-only. | Gate behind `featureFlags.dispatchMapEnabled = false`; hide nav/hero links; disable mock telemetry fallback in live mode so fake Phnom Penh couriers never appear. |
| **Courier Suggestions & Assignment** | `OrdersApi` (`/courier-suggestions`, `/assign-courier`), `OrderActionsComponent` picker | Not implemented; `POST /admin/orders/{id}/dispatch` transitions status directly without courier assignment. | Remove live calls to `/courier-suggestions` & `/assign-courier`; dispatch directly via `POST /admin/orders/{id}/dispatch`. |
| **Developer API Keys** | `SettingsPage` Tab 2, `SettingsApi` (`/admin/settings/api-keys*`) | No Java controller/service (`api_keys` SQL-only; `secret_hash` makes `/reveal` impossible). | Gate behind `featureFlags.apiKeysEnabled = false`; hide or show deferred notice without firing HTTP calls. |
| **Webhook Management** | `SettingsPage` Tab 3, `SettingsApi` (`/admin/settings/webhooks*`) | No Java controller/service (`webhook_subscriptions` SQL-only). | Gate behind `featureFlags.webhooksEnabled = false`; hide or show deferred notice without firing HTTP calls. |
| **Review Approval / Flagging Moderation** | `ReviewsPage` status tabs, `ReviewsApi` (`PATCH /{id}/status`) | `product_reviews` has no `status` column; reviews are immediately public; only `DELETE /admin/reviews/{id}` exists. | Replace status tabs with `minRating`/`maxRating` filters; replace Approve/Flag with confirmed permanent Delete (`featureFlags.reviewModerationEnabled = false`). |
| **Global Inventory / Variant List** | `InventoryPage` (expects all variants from `GET /admin/products`) | No global variants endpoint; `GET /admin/products` omits `variants`. | Paginate products server-side + bounded-concurrency `getById` hydration with `AbortSignal`; clearly label page-scoped totals vs global `lowStockVariantCount`. |
| **Customer LTV & All-Time Order Counts in List** | `CustomersPage` (`totalOrders`, `lifetimeSpend`, `recentOrders[]`) | `GET /admin/users` returns `ordersCount: null` and no `lifetimeSpend`/`recentOrders[]`. | Render verified `UserResponse` fields in list; fetch `GET /admin/orders?customerId={id}` in drawer. |
| **Dashboard `%` Deltas, Active Couriers & Category Split** | `DashboardPage`, `RevenueChartComponent` | Absent from `AdminCommerceSummaryResponse` and `AdminSalesAnalyticsResponse`. | Omit `%` delta pills; replace Active Fleet with `totalUsers` or `pendingRefundRequests`; remove synthetic `0.42x` chart series. |
| **Mock-Data Direct Fallbacks** | `categories.page.ts`, `inventory.page.ts`, `product-editor.page.ts`, `promotions.page.ts`, `reviews.page.ts`, `fleet-realtime.service.ts` | N/A (client-side mock artifacts) | Remove all `INITIAL_MOCK_*` imports outside `src/app/core/mock/`; surface real API error states instead of silent fallback. |

---

## G. Verification Evidence

### 1. Commands Executed & Results

```text
# 1. Frontend Node, npm, dependency presence & TypeScript checks
$ node -v; npm -v; Test-Path node_modules;
  npx --no-install tsc --noEmit -p tsconfig.app.json;
  npx --no-install tsc --noEmit -p tsconfig.spec.json
v24.14.1
11.12.1
True
TSC_APP_EXIT=0
TSC_SPEC_EXIT=0

# 2. Frontend production build
$ npm run build
Initial total: 938.55 kB raw | 228.98 kB estimated transfer
Lazy chunks: dispatch-map-page 1.93 MB, index (echarts) 1.14 MB, ...
Application bundle generation complete. [10.653 seconds]
Exit code: 0

# 3. Frontend Vitest suite (single-run)
$ npx --no-install ng test --watch=false
RUN v4.1.12 D:/PRACTICE/ma_backend/ecommerce-MA-admin-portal
Test Files  44 passed (44)
     Tests  167 passed (167)
  Duration  5.27s
Exit code: 0

# 4. Repository cleanliness & existing working-tree state
$ git -C ecommerce-MA-admin-portal status --short
?? docs/frontend-api-integration-roadmap.md

$ git -C ecommerce-MA-backend status --short
 M backend/src/main/resources/application.properties
# (Pre-existing uncommitted edit adding http://localhost:4200 to app.cors.allowed-origins)

# 5. Environment file presence check (no secrets read/printed)
ecommerce-MA-backend/.env         -> False
ecommerce-MA-backend/backend/.env -> False
ecommerce-MA-admin-portal/.env    -> False

# 6. Local TCP listener inspection
LocalPort 4200 (::1)     -> LISTENING (Angular dev server)
LocalPort 5432 (0.0.0.0) -> LISTENING (PostgreSQL)
LocalPort 8080           -> NOT LISTENING (Spring Boot backend stopped)
```

### 2. Runtime Endpoint Probe Results

| Probe | Target | Outcome | Classification |
|---|---|---|---|
| Backend Health | `GET http://localhost:8080/actuator/health` | Connection failed / timed out (no listener on port `8080`) | **Implemented but unavailable** |
| Backend Info | `GET http://localhost:8080/actuator/info` | Connection failed / timed out | **Implemented but unavailable** |
| OpenAPI Schema | `GET http://localhost:8080/v3/api-docs` | Connection failed / timed out | **Implemented but unavailable** |
| Public Taxonomy | `GET http://localhost:8080/api/v1/catalog/departments` | Connection failed / timed out | **Implemented but unavailable** |
| Public Settings | `GET http://localhost:8080/api/v1/storefront/settings` | Connection failed / timed out | **Implemented but unavailable** |
| Current User Auth | `GET http://localhost:8080/api/v1/users/me` | Connection failed / timed out + no Supabase test JWT | **Implemented but unavailable / Authentication not configured / Requires external credentials** |
| CORS Preflight | `OPTIONS http://localhost:8080/api/v1/users/me` (`Origin: http://localhost:4200`) | Connection failed / timed out | **Implemented but unavailable / Not yet verified** |
| Product Image Upload | `POST /api/v1/admin/products` (multipart) | Not executed (read-only phase + backend offline + storage keys unconfigured) | **Requires external credentials / Not yet verified** |
| Couriers / Dispatch / API Keys / Webhooks / Review Moderation | `/api/v1/admin/{couriers,settings/api-keys,settings/webhooks,...}` | Confirmed absent in backend Java codebase | **Not implemented** |

### 3. Source-Verified Response Envelope Examples (Redacted Schema)

```json
// SuccessResponse<UserResponse> (GET /api/v1/users/me)
{
  "statusCode": 200,
  "message": "User profile retrieved successfully",
  "timestamp": "2026-12-29T09:00:00.000",
  "payload": {
    "id": "<uuid>",
    "email": "<redacted-email>",
    "fullName": "<redacted-name>",
    "phoneNumber": "<redacted-phone>",
    "avatarUrl": null,
    "tier": "Member",
    "role": "ROLE_ADMIN",
    "active": true,
    "ordersCount": 0,
    "wishlistCount": 0,
    "addressesCount": 0,
    "createdAt": "2026-01-01T00:00:00Z",
    "updatedAt": "2026-01-01T00:00:00Z"
  }
}

// PaginationResponse<List<OrderSummaryResponse>> (GET /api/v1/admin/orders?page=0&size=20)
{
  "statusCode": 200,
  "message": "Orders retrieved successfully",
  "page": 1,
  "size": 20,
  "totalElements": 42,
  "totalPages": 3,
  "first": true,
  "last": false,
  "empty": false,
  "hasNext": true,
  "hasPrevious": false,
  "timestamp": "2026-12-29T09:00:00.000",
  "payload": []
}

// ErrorResponse (400 VALIDATION_ERROR)
{
  "statusCode": 400,
  "message": "Request validation failed",
  "error": "VALIDATION_ERROR",
  "details": { "exchangeRateKhr": "Exchange rate (KHR) must be at least 1.00" },
  "timestamp": "2026-12-29T09:00:00.000",
  "path": "/api/v1/admin/settings"
}
```

### 4. Checks That Could Not Be Completed & Why
- **Live `/actuator/health`, `/v3/api-docs`, and public GET verification**: Backend is not running on port `8080`.
- **Live CORS preflight (`http://localhost:4200`)**: Backend is not running on port `8080`.
- **Live Supabase ES256 JWT login & `ROLE_ADMIN` vs `ROLE_CUSTOMER` `/users/me` + `/admin/**` verification**: Backend offline, `supabase` profile not active, placeholder frontend Supabase config, no test credentials provided.
- **Live multipart image upload & Bakong KHQR reconciliation**: Requires running backend in `supabase` profile with `SUPABASE_SERVICE_ROLE_KEY`, `catalog-media` bucket, and `BAKONG_API_TOKEN` (and write mutations are forbidden in Phase 0).

---

## H. Phase 0 Acceptance Checklist

Evaluated against `docs/frontend-api-integration-roadmap.md` Section 7 — Phase 0 Acceptance Criteria:

| # | Roadmap Acceptance Criterion | Status | Explanation |
|---|---|---|---|
| 1 | Zero source files modified in either frontend or backend repository. | **PASS** | Verified via `git status` on both repos; zero source, config, migration, or dependency changes were made (only this report was added; `application.properties` edit in backend predated Phase 0). |
| 2 | Frontend baseline build and Vitest suite status documented. | **PASS** | `tsc --noEmit` (app & spec: 0 errors), `npm run build` (0 errors, `938.55 kB`), and `ng test --watch=false` (44/44 files, 167/167 tests passed) executed and recorded. |
| 3 | External prerequisites (CORS, `supabase-jwt`, admin account, storage credentials) verified or explicitly documented as **Blocked** with owner action items. | **BLOCKED** *(Documented)* | All prerequisites were verified in source code and explicitly documented with owner action items in Section E, but live runtime verification for health, OpenAPI, CORS preflight, `supabase-jwt` `/users/me`, and storage credentials could not run because the backend is offline and Supabase credentials are not configured. |
| 4 | User explicitly approves Phase 0 completion and authorizes Phase 1. | **NOT VERIFIED** *(Pending Review)* | Awaiting user review of this report, decisions on open items below, and explicit approval to start Phase 1. |

---

## I. Phase 1 Readiness Assessment

### What Is Ready Now
- Frontend builds cleanly and all 167 baseline Vitest tests pass.
- All backend API contracts, DTOs, validation rules, error formats, pagination semantics, and unsupported features are 100% verified from actual Java source code.
- Phase 1's entire scope (`api-response.model.ts`, `api-adapter.ts`, `AuthTokenProvider`, `authInterceptor`, `errorInterceptor`, `environment.model.ts` / validator, and unit tests) depends only on the verified contracts—not on a live running backend—and preserves existing mock-mode tests.

### What Must Be Resolved Before Live Integration (Phase 2+)
1. Start the Spring Boot backend with `APP_SECURITY_MODE=supabase-jwt` (or `--spring.profiles.active=supabase`).
2. Confirm/commit `http://localhost:4200` in backend `app.cors.allowed-origins` and verify live `OPTIONS` preflight.
3. Supply valid local `supabaseUrl` + public `supabaseAnonKey` and an authorized `ROLE_ADMIN` (plus `ROLE_CUSTOMER`) test account with matching `public.users` row.
4. Confirm backend `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `catalog-media` bucket before Phase 5 image upload testing, and `BAKONG_API_TOKEN` before Phase 7 KHQR reconcile testing.

### What Can Be Handled Purely Through Frontend-Only Adaptations
- Envelope unwrapping (`SuccessResponse<T>`, `PaginationResponse<T[]>`, `204 No Content`), 1-based ↔ 0-based page normalization, and `ApiError` + form field error mapping (Phase 1).
- Authoritative `/api/v1/users/me` profile/role loading, null-session & account-switch cleanup, and circular-DI elimination via `AuthTokenProvider` (Phase 2).
- Dashboard real-metric alignment & sparse-date zero-filling (Phase 3); client-side cached Taxonomy tree assembly (Phase 4); multipart `FormData` product creation (`product` JSON string + `images` files) and Summary/Detail DTO separation (Phase 5); bounded-concurrency Inventory hydration with delta stock math and page-scoped KPI labels (Phase 6); dedicated Order action endpoints & COD pre-delivery refund guardrails (Phase 7); Customers/Promotions/Reviews/Settings contract alignment (Phase 8); feature-flag gating for all unsupported modules and removal of all `INITIAL_MOCK_*` fallbacks (Phase 10).

### Decisions Requiring Your Approval
1. **Phase 0 Sign-Off Path**: Do you approve closing Phase 0 with the live runtime probes explicitly recorded as **Blocked** and proceeding immediately to **Phase 1 (Frontend API Foundation)**, OR would you prefer to start the backend in `supabase-jwt` mode first so we can run live probes before starting Phase 1?
2. **Backend `application.properties` CORS Change**: Confirm whether the uncommitted `http://localhost:4200` addition in `ecommerce-MA-backend/backend/src/main/resources/application.properties` will be retained/committed by the backend owner (and confirm the planned staging/production Admin Portal origin URL).
3. **Frontend-Only Workarounds Acceptance**: Please confirm sign-off on the roadmap's frontend-only adaptations for unsupported/partial backend features:
   - Client-side cached 3-tier Taxonomy tree assembly (Phase 4)
   - Paginated Inventory hydration with explicitly labeled page-scoped totals vs global `lowStockVariantCount` (Phase 6)
   - Direct `POST /dispatch` without courier assignment & COD refund blocked before `DELIVERED` (Phase 7)
   - Review permanent deletion + rating filters replacing Approve/Flag moderation (Phase 8)
   - Feature-flagging Couriers, Live Dispatch Map, Developer API Keys, and Webhooks to `false` (Phase 10).
