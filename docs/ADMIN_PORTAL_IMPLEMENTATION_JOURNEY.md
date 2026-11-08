# Admin Portal Implementation Journey: Phase-by-Phase Execution Guide

**Target Repository**: `ecommerce-MA-admin-portal`  
**Tech Stack**: Angular 21 (Standalone, Signals, OnPush), Tailwind CSS, Spartan UI, TanStack Query & Table, Mapbox GL JS, Apache ECharts, Supabase JS SDK.  
**Authoritative References**:
- Spec: [`ADMIN_PORTAL_ANGULAR_SPEC.md`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/ADMIN_PORTAL_ANGULAR_SPEC.md)
- Gap Guide: [`docs/ADMIN_PORTAL_GAP_AND_MIGRATION_GUIDE.md`](file:///d:/Sv23/Flutter/MA/ecommerce-MA-admin-portal/docs/ADMIN_PORTAL_GAP_AND_MIGRATION_GUIDE.md)

---

## Phase 1: Order State Machine Expansion (9 States)

### Goal
Align the Admin Portal order lifecycle with the backend canonical database (`order_status_enum`), enabling the store to stage parcels for pickup and couriers to mark delivery departures.

- [ ] **Step 1.1: Update Order Models & Transition Rules**
  - **File**: `src/app/models/order.ts`
  - **Action**: Add `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`, and `REFUNDED` to `OrderStatus`:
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
    ```
  - **Update `ORDER_TRANSITIONS`**:
    - `PROCESSING`: Add `{ label: 'Mark Ready for Pickup', to: 'READY_FOR_PICKUP' }`.
    - `READY_FOR_PICKUP`: Add `{ label: 'Assign & Dispatch', to: 'DISPATCHED' }`.
    - `DISPATCHED`: Add `{ label: 'Depart for Delivery', to: 'OUT_FOR_DELIVERY' }`.
    - `OUT_FOR_DELIVERY`: Add `{ label: 'Confirm Delivered', to: 'DELIVERED' }`.
    - `DELIVERED`: Add `{ label: 'Issue Refund', to: 'REFUNDED', danger: true }`.

- [ ] **Step 1.2: Update StatusBadgeComponent**
  - **File**: `src/app/shared/status-badge/status-badge.component.ts`
  - **Action**: Add semantic Tailwind color mappings:
    - `READY_FOR_PICKUP`: Indigo badge (`bg-indigo-50 text-indigo-700 border-indigo-200`).
    - `OUT_FOR_DELIVERY`: Purple badge (`bg-purple-50 text-purple-700 border-purple-200`).
    - `REFUNDED`: Neutral slate badge (`bg-neutral-100 text-neutral-600 border-neutral-300`).

- [ ] **Step 1.3: Update OrdersPage Filter Tabs**
  - **File**: `src/app/features/orders/orders.page.ts`
  - **Action**: Add tabs for `READY_FOR_PICKUP` and `OUT_FOR_DELIVERY` so fulfillment and dispatch operators can filter orders in each stage.

---

## Phase 2: Catalog Taxonomy & 3-Tier Product Editor

### Goal
Replace the hardcoded flat category select with a live cascaded hierarchy (`Department` → `Category` → `Subcategory`) binding to `subcategoryId` (UUID).

- [ ] **Step 2.1: Create Taxonomy Models & API Client**
  - **Files to Create**:
    - `src/app/models/taxonomy.ts`:
      ```typescript
      export interface Subcategory {
        id: string; // UUID
        categoryId: string;
        slug: string;
        name: string;
      }
      export interface Category {
        id: string; // UUID
        departmentId: string;
        slug: string;
        name: string;
        subcategories: Subcategory[];
      }
      export interface Department {
        id: string; // UUID
        slug: string;
        name: string;
        categories: Category[];
      }
      ```
    - `src/app/api/taxonomy.api.ts`:
      ```typescript
      @Injectable({ providedIn: 'root' })
      export class TaxonomyApi {
        private readonly http = inject(HttpClient);
        private readonly baseUrl = `${environment.apiBaseUrl}/admin/taxonomy`;

        getTree(): Promise<Department[]> {
          return firstValueFrom(this.http.get<Department[]>(`${this.baseUrl}/tree`));
        }
      }
      ```

- [ ] **Step 2.2: Update Product Model**
  - **File**: `src/app/models/product.ts`
  - **Action**: Add `subcategoryId: string;` and `brand: string;` to `Product`.

- [ ] **Step 2.3: Refactor Product Editor Form**
  - **File**: `src/app/features/products/product-editor.page.ts`
  - **Action**:
    - Load taxonomy tree using `injectQuery({ queryKey: ['taxonomy-tree'], queryFn: () => this.taxonomyApi.getTree() })`.
    - Create cascaded signals:
      - `selectedDepartment = signal<string>('')`
      - `availableCategories = computed(...)`
      - `availableSubcategories = computed(...)`
    - Bind the subcategory select directly to form control `subcategoryId`.

---

## Phase 3: Connect Standalone Pages to Live APIs

### Goal
Replace private in-memory signals in `CategoriesPage`, `PromotionsPage`, and `ReviewsPage` with real API clients.

- [ ] **Step 3.1: Connect Categories Page**
  - **File**: `src/app/features/categories/categories.page.ts`
  - **Action**: Replace `newCat` mock array with `injectQuery` calling `TaxonomyApi.getTree()`. Implement "Add Category" modal calling `TaxonomyApi.createCategory()`.

- [ ] **Step 3.2: Connect Promotions Page**
  - **Files**:
    - Create `src/app/api/promotions.api.ts` (`list()`, `create()`, `toggleActive()`, `delete()`).
    - Update `src/app/features/promotions/promotions.page.ts` to bind TanStack Query to `/api/v1/admin/promotions`.

- [ ] **Step 3.3: Connect Reviews Page**
  - **Files**:
    - Create `src/app/api/reviews.api.ts` (`list()`, `moderateStatus()`).
    - Update `src/app/features/reviews/reviews.page.ts` to allow store moderators to approve or flag customer reviews.

---

## Phase 4: Dispatch Map & Realtime Fleet Integration

### Goal
Connect the live Mapbox dispatch map to Supabase Realtime WebSocket broadcasts.

- [ ] **Step 4.1: Connect FleetRealtimeService to Supabase**
  - **File**: `src/app/features/dispatch/fleet-realtime.service.ts`
  - **Action**:
    - Subscribe to Supabase channel `fleet:telemetry`.
    - On incoming coordinate `{ courierId, latitude, longitude, bearing, speed }`, update the couriers signal.
    - Clean up channel subscription in `DestroyRef`.

- [ ] **Step 4.2: Courier Marker Smooth Animation**
  - **File**: `src/app/features/dispatch/courier-marker.ts`
  - **Action**: Ensure marker bearing rotation uses `marker.setRotation(bearing)` with `rotationAlignment: 'map'` to prevent CSS stacking bugs.

---

## Phase 5: Production Backend Integration Cutover

### Goal
Switch from the in-memory mock interceptor to the real Spring Boot backend.

- [ ] **Step 5.1: Configure Environment Variables**
  - **File**: `src/environments/environment.development.ts`
  - **Action**:
    ```typescript
    export const environment = {
      production: false,
      useMockData: false, // ⚠️ Disable mock database & interceptor
      apiBaseUrl: 'http://localhost:8080/api/v1',
      supabaseUrl: 'https://<your-project>.supabase.co',
      supabaseAnonKey: '<your-anon-key>',
      mapboxToken: '<your-mapbox-token>',
    };
    ```

- [ ] **Step 5.2: Verify Auth Interceptor & Roles**
  - **File**: `src/app/core/http/auth.interceptor.ts`
  - **Action**: Ensure `Authorization: Bearer <token>` is sent to `http://localhost:8080/api/v1`.
  - **Verification**: Sign in with an account containing `app_metadata: { role: 'ROLE_ADMIN' }`. Confirm successful access to dashboard and catalog.
