# Admin Portal (Angular): Gap Analysis & Backend Migration Guide

> **Status, January 2027:** the gaps below are kept as history. Orders, payments, refunds, products, customers, promotions, settings, banners and the dashboard are now written for the live API. Courier assignment and the dispatch map were dropped in favour of manual delivery. See section 11 of [ASSUMPTIONS.md](ASSUMPTIONS.md) for current behaviour, and the [README](../README.md) for live setup.

**Target Application**: `ecommerce-MA-admin-portal`  
**Current Tech Stack**: Angular 21 (Signals, `@if/@for`, OnPush), Tailwind CSS, Spartan UI, TanStack Query, TanStack Table, Mapbox GL JS, ECharts, MockDbService (`mockInterceptor`).  
**Purpose**: Document all functional and structural mismatches between the current Angular Admin UI and the planned Spring Boot + PostgreSQL backend, with exact step-by-step code migration instructions.

---

## 1. Executive Summary of Gaps

While the UI components and layout of the Admin Portal are cleanly implemented, the app currently runs in an isolated simulated environment (`environment.useMockData = true`). Several key assumptions in the frontend diverge from the canonical database schema and REST API specifications:

| Area | Current Admin Implementation | Backend Canonical Spec | Severity |
| :--- | :--- | :--- | :--- |
| **Order Status Enum** | 6 states (`PAYMENT_PENDING`, `PAID`, `PROCESSING`, `DISPATCHED`, `DELIVERED`, `CANCELLED`) | 9 states (adds `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`, `REFUNDED`) | **High** (Breaks order fulfillment pipeline) |
| **Product Taxonomy** | Flat category string (`category: 'Tops' \| 'Bottoms' ...`) in Product Editor | 3-tier hierarchy (`Department` → `Category` → `Subcategory`) with `subcategory_id (UUID)` foreign key | **High** (Admin cannot create valid products in Postgres) |
| **Variant Stock API** | Calls `PATCH /admin/variants/{id}/stock` in `CatalogApi` | Planned as `PATCH /api/v1/admin/products/variants/{id}/stock` in API docs | **Medium** (URL path discrepancy) |
| **Dashboard Metrics** | Calls `GET /admin/analytics/summary` & `GET /admin/analytics/revenue` | Planned as `GET /api/v1/admin/dashboard/kpi` | **Low** (Format & naming alignment needed) |
| **Taxonomy Management** | `CategoriesPage` operates on local in-memory signal state; no API client | Backed by `departments`, `categories`, `subcategories` tables | **Medium** (Categories page is disconnected from database) |
| **Promotions & Reviews** | UI pages exist (`promotions.page.ts`, `reviews.page.ts`) but use hardcoded signals | Backed by `coupons` and `product_reviews` tables in canonical schema | **Medium** (Missing API services) |
| **Mock Layer Dependency** | Relies on `mockInterceptor` and `MockDbService` | Needs real Spring Boot backend running with Supabase Auth RS256 JWT | **High** (Transition to live network calls) |

---

## 2. Gap 1: Order Status Machine Alignment

### The Problem
In [`src/app/models/order.ts`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/src/app/models/order.ts), the `OrderStatus` type only defines 6 states:
```typescript
// CURRENT (INCOMPLETE)
export type OrderStatus =
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'PROCESSING'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED';
```
In the canonical database (`order_status_enum` in `DATABASE_CANONICAL_SCHEMA.md`), the lifecycle of an order is:
```
PAYMENT_PENDING ➔ PAID ➔ PROCESSING ➔ READY_FOR_PICKUP ➔ DISPATCHED ➔ OUT_FOR_DELIVERY ➔ DELIVERED
         \            \            \                                                 /
          ➔ CANCELLED  ➔ REFUNDED   ➔ CANCELLED                           REFUNDED ➔
```
Without `READY_FOR_PICKUP` and `OUT_FOR_DELIVERY`:
1. The store warehouse cannot indicate when packing is finished and the parcel is staged for courier collection.
2. The dispatch map and courier telemetry cannot distinguish between an order that is simply assigned (`DISPATCHED`) vs. actively on the road to the customer (`OUT_FOR_DELIVERY`).

### Required Migration
Update [`src/app/models/order.ts`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/src/app/models/order.ts):

```typescript
export type OrderStatus =
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'PROCESSING'
  | 'READY_FOR_PICKUP'
  | 'DISPATCHED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export const ORDER_TRANSITIONS: Record<OrderStatus, { label: string; to: OrderStatus; danger?: boolean }[]> = {
  PAYMENT_PENDING: [
    { label: 'Verify Payment', to: 'PAID' },
    { label: 'Cancel Order', to: 'CANCELLED', danger: true },
  ],
  PAID: [
    { label: 'Start Fulfillment', to: 'PROCESSING' },
    { label: 'Issue Full Refund', to: 'REFUNDED', danger: true },
  ],
  PROCESSING: [
    { label: 'Mark Ready for Pickup', to: 'READY_FOR_PICKUP' },
    { label: 'Cancel Order', to: 'CANCELLED', danger: true },
  ],
  READY_FOR_PICKUP: [
    { label: 'Assign & Dispatch Courier', to: 'DISPATCHED' },
  ],
  DISPATCHED: [
    { label: 'Depart for Delivery', to: 'OUT_FOR_DELIVERY' },
  ],
  OUT_FOR_DELIVERY: [
    { label: 'Confirm Delivered', to: 'DELIVERED' },
  ],
  DELIVERED: [
    { label: 'Process Return/Refund', to: 'REFUNDED', danger: true },
  ],
  CANCELLED: [],
  REFUNDED: [],
};
```

Update [`src/app/shared/status-badge/status-badge.component.ts`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/src/app/shared/status-badge/status-badge.component.ts) to provide badge styles for the new states:
- `READY_FOR_PICKUP`: Indigo badge (`bg-indigo-50 text-indigo-700 border-indigo-200`)
- `OUT_FOR_DELIVERY`: Purple badge (`bg-purple-50 text-purple-700 border-purple-200`)
- `REFUNDED`: Slate badge (`bg-neutral-100 text-neutral-600 border-neutral-300`)

---

## 3. Gap 2: Product Taxonomy & Catalog Hierarchy

### The Problem
In [`src/app/models/product.ts`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/src/app/models/product.ts) and [`product-editor.page.ts`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/src/app/features/products/product-editor.page.ts):
- `Product.category` is a flat string (`'Tops' | 'Bottoms' | 'Outerwear' | 'Accessories' | 'Footwear'`).
- The canonical database schema specifies:
  - `departments` (Women, Men, Kids, Lifestyle)
  - `categories` (Clothing, Shoes, Bags, Accessories)
  - `subcategories` (Coats & Trench, Shirts, Trousers...)
  - `products.subcategory_id UUID NOT NULL REFERENCES subcategories(id)`
- When submitting `POST /admin/products`, the Spring Boot backend will reject the request if `subcategoryId` (UUID) is missing or invalid.

### Required Migration

#### 1. Define Taxonomy Models (`src/app/models/taxonomy.ts`)
```typescript
export interface Department {
  id: string; // UUID
  slug: string;
  name: string;
  displayOrder: number;
  categories: Category[];
}

export interface Category {
  id: string; // UUID
  departmentId: string;
  slug: string;
  name: string;
  imageUrl?: string;
  subcategories: Subcategory[];
}

export interface Subcategory {
  id: string; // UUID
  categoryId: string;
  slug: string;
  name: string;
}
```

#### 2. Update Product Interface (`src/app/models/product.ts`)
```typescript
export interface Product {
  id: string; // UUID (matches uuid_id in Postgres)
  legacyId?: number; // Integer ID for legacy mobile compatibility
  title: string;
  brand: string;
  subcategoryId: string; // UUID FK to subcategories table
  categoryName?: string; // Resolved for display in tables
  departmentName?: string;
  description: string;
  material?: string;
  care?: string;
  basePrice: number;
  originalPrice: number;
  discountPercent: number;
  isNew: boolean;
  isFeatured: boolean;
  images: string[];
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}
```

#### 3. Update Product Editor Form (`product-editor.page.ts`)
Replace the flat category select with a cascaded 3-tier dropdown:
- **Department** (Select `Women` / `Men` / etc.)
- **Category** (Filtered by chosen department)
- **Subcategory** (Filtered by chosen category → binds to `subcategoryId` form control)

---

## 4. Gap 3: API Endpoint Reconciliation

To avoid breaking changes between the Angular HTTP calls and the Spring Boot controller routes, adopt the following unified routing scheme:

| Feature | Angular API Service (`src/app/api/`) | Current URL in Angular | Unified Backend Target Route | Resolution |
| :--- | :--- | :--- | :--- | :--- |
| **List Orders** | `OrdersApi.list()` | `/admin/orders` | `/api/v1/admin/orders` | Standardize with `/api/v1` prefix in `environment.apiBaseUrl` |
| **Order Transition** | `OrdersApi.transition()` | `/admin/orders/{id}/transition` | `/api/v1/admin/orders/{id}/transition` | Implement in `AdminOrderController` |
| **Courier Suggestions** | `OrdersApi.getCourierSuggestions()` | `/admin/orders/{id}/courier-suggestions` | `/api/v1/admin/orders/{id}/courier-suggestions` | Spring Boot uses PostGIS `ST_DWithin` to find top 5 couriers |
| **Assign Courier** | `OrdersApi.assignCourier()` | `/admin/orders/{id}/assign-courier` | `/api/v1/admin/orders/{id}/assign-courier` | Updates order courier_id, status to `DISPATCHED` |
| **Variant Stock Patch** | `CatalogApi.updateVariantStock()` | `/admin/variants/{id}/stock` | `/api/v1/admin/variants/{id}/stock` | **Keep Angular route!** Implement `@PatchMapping("/admin/variants/{id}/stock")` in backend |
| **Analytics Summary** | `AnalyticsApi.getSummary()` | `/admin/analytics/summary` | `/api/v1/admin/analytics/summary` | Return KPI payload: revenue, growth, activeOrders, lowStock |
| **Analytics Revenue** | `AnalyticsApi.getRevenueSeries()` | `/admin/analytics/revenue?range=30d` | `/api/v1/admin/analytics/revenue` | Group daily revenue from `orders` where `status = 'DELIVERED'` |
| **Couriers Shift** | `CouriersApi.toggleShift()` | `/admin/couriers/{id}/shift` | `/api/v1/admin/couriers/{id}/shift` | Toggle `is_active_shift` boolean on `couriers` table |
| **Customers** | `CustomersApi.list()` | `/admin/customers` | `/api/v1/admin/customers` | Page through `users` table where `role = 'ROLE_CUSTOMER'` |

---

## 5. Gap 4: Connect Disconnected Pages to Live Backend

### 1. Categories Page (`features/categories/categories.page.ts`)
- **Current**: Manipulates a private `categories = signal<CategoryItem[]>([...])`.
- **Target**: Create `src/app/api/taxonomy.api.ts`:
  ```typescript
  @Injectable({ providedIn: 'root' })
  export class TaxonomyApi {
    private readonly http = inject(HttpClient);
    private readonly baseUrl = `${environment.apiBaseUrl}/admin/taxonomy`;

    getTree(): Promise<Department[]> {
      return firstValueFrom(this.http.get<Department[]>(`${this.baseUrl}/tree`));
    }
    createCategory(deptId: string, name: string): Promise<Category> {
      return firstValueFrom(this.http.post<Category>(`${this.baseUrl}/categories`, { deptId, name }));
    }
    createSubcategory(catId: string, name: string): Promise<Subcategory> {
      return firstValueFrom(this.http.post<Subcategory>(`${this.baseUrl}/subcategories`, { catId, name }));
    }
  }
  ```
- Bind `injectQuery` in `CategoriesPage` to load live department/category tree.

### 2. Promotions Page (`features/promotions/promotions.page.ts`)
- **Current**: In-memory fake array of promo codes.
- **Target**: Create `src/app/api/promotions.api.ts` connecting to PostgreSQL `coupons` table.
- Support fields matching schema: `code`, `discountType` (`PERCENTAGE` | `FIXED_AMOUNT`), `discountValue`, `minOrderAmount`, `maxDiscountAmount`, `startDate`, `endDate`, `usageLimit`, `isActive`.

### 3. Reviews Page (`features/reviews/reviews.page.ts`)
- **Current**: In-memory list of customer reviews.
- **Target**: Create `src/app/api/reviews.api.ts` connecting to `product_reviews` table.
- Support status moderation (`APPROVED` / `FLAGGED` / `DELETED`).

---

## 6. Migration from Mock to Live Backend

When the Spring Boot backend is booted:

1. **Configure Environment Variables** in [`src/environments/environment.development.ts`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/src/environments/environment.development.ts):
   ```typescript
   export const environment = {
     production: false,
     useMockData: false, // ⚠️ Set to false to disable MockInterceptor
     apiBaseUrl: 'http://localhost:8080/api/v1',
     supabaseUrl: 'https://<your-project>.supabase.co',
     supabaseAnonKey: '<your-anon-key>',
     mapboxToken: '<your-mapbox-gl-token>',
   };
   ```
2. **Verify CORS Configuration in Spring Boot**:
   Ensure `WebMvcConfigurer` in the backend allows requests from `http://localhost:4200` with headers `Authorization, Content-Type, Accept`.
3. **Verify Token Passthrough**:
   The existing [`authInterceptor`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/src/app/core/http/auth.interceptor.ts) already checks `if (!req.url.startsWith(environment.apiBaseUrl)) return next(req);` and attaches `Authorization: Bearer <token>`. Ensure the user logged in via Supabase has `app_metadata.role = 'ROLE_ADMIN'`.
