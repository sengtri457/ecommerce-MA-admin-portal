# MA E-Commerce: Admin Portal Specification (Angular \+ TypeScript)

**Tech Stack**: Angular (latest stable, standalone components \+ Signals), TypeScript (strict), Angular CLI (esbuild/Vite application builder), Tailwind CSS, Spartan UI (shadcn-style for Angular) \+ Angular CDK, TanStack Query (Angular adapter), TanStack Table (Angular adapter), ngx-echarts (charts), Mapbox GL JS (used directly), Supabase JS SDK, Angular `HttpClient`.

> \[\!NOTE\] **Database Schema**: Table definitions, columns and constraints are authoritative only in [`DATABASE_CANONICAL_SCHEMA.md`](http://DATABASE_CANONICAL_SCHEMA.md). This file never redefines them.  
>   
> \[\!NOTE\] **Migration**: This document replaces `ADMIN_PORTAL_REACT_TSX_SPEC.md`. Features, routes and business rules are unchanged. Only the frontend stack and the implementation patterns changed. Section 9 lists real fixes made to the original spec while migrating.

---

## 1\. Executive Overview & Architecture

The **MA E-Commerce Admin Portal** is an enterprise web dashboard for store managers, fulfillment coordinators and dispatch operators. It talks to:

1. **Supabase Auth**: signs in administrators (email/password or SSO) and exposes the role claim.  
2. **Spring Boot REST APIs**: catalog, inventory, orders, customers, analytics. The backend is the final authority on permissions.  
3. **Supabase Realtime**: live courier telemetry, shown on an interactive map.

```
flowchart TD
    subgraph Browser ["Admin Web Portal (Angular)"]
        Router["Angular Router (lazy routes + functional guards)"]
        Query["TanStack Query (server state cache)"]
        Signals["Signals (UI + realtime state)"]
        UI["Spartan UI + Tailwind Design System"]
        FleetMap["Mapbox GL JS (Dispatch Map)"]
        AuthSvc["AuthService (Supabase JS)"]
        Http["HttpClient + Interceptors"]
    end

    subgraph SupabaseCloud ["Supabase Services"]
        Auth["Supabase Auth (Admin JWT)"]
        Storage["Supabase Storage (Images / Banners)"]
        RT["Supabase Realtime (Courier Telemetry)"]
    end

    subgraph SpringBackend ["Spring Boot Core API"]
        AdminAPI["/api/v1/admin/* (ROLE_ADMIN)"]
    end

    AuthSvc -->|Sign in / session| Auth
    Query --> Http -->|Bearer JWT| AdminAPI
    FleetMap -->|fleet:telemetry| RT
    UI -->|WebP uploads| Storage
```

---

## 2\. React → Angular Migration Map

| Concern | React version | Angular version |
| :---- | :---- | :---- |
| Framework | React 19 | Angular (standalone, Signals, `@if/@for` control flow) |
| Build tool | Vite | Angular CLI application builder (esbuild \+ Vite dev server) |
| Routing | React Router v6 | `@angular/router`, lazy `loadComponent`, functional guards |
| Server state | TanStack Query (React) | `@tanstack/angular-query-experimental` (`injectQuery`, `injectMutation`) |
| Tables | TanStack Table (React) | `@tanstack/angular-table` (`createAngularTable`) |
| HTTP | Axios \+ interceptors | `HttpClient` \+ functional `HttpInterceptorFn` |
| UI primitives | shadcn/ui (Radix) | Spartan UI (`@spartan-ng/brain` \+ helm) \+ Angular CDK |
| Charts | Recharts | ngx-echarts (Apache ECharts) |
| Map | Mapbox GL in `useEffect` | Mapbox GL in a component, lifecycle via `afterNextRender` / `DestroyRef` |
| Local state | `useState` / `useRef` | `signal()`, `computed()`, `effect()`, `viewChild()` |
| Context | React Context | Injectable services (`providedIn: 'root'`) |
| Hooks | `useAuth`, `useRealtimeFleet`, `useDebounce` | `AuthService`, `FleetRealtimeService`, RxJS `debounceTime` / `toSignal` |
| Forms | uncontrolled inputs | Typed Reactive Forms |
| Env vars | `import.meta.env.VITE_*` | `src/environments/environment*.ts` |

---

## 3\. Directory & Component Architecture

Feature-first structure. Every component is standalone and `OnPush`.

```
admin-portal/
├── public/
│   └── favicon.svg
├── src/
│   ├── environments/
│   │   ├── environment.ts
│   │   └── environment.development.ts
│   ├── app/
│   │   ├── app.component.ts
│   │   ├── app.config.ts              // providers: router, http, query, echarts
│   │   ├── app.routes.ts              // lazy routes + guards
│   │   ├── core/
│   │   │   ├── supabase.client.ts     // single createClient instance
│   │   │   ├── auth/
│   │   │   │   ├── auth.service.ts    // session signal, role check
│   │   │   │   ├── admin.guard.ts     // CanActivateFn
│   │   │   │   └── login.page.ts
│   │   │   └── http/
│   │   │       ├── auth.interceptor.ts
│   │   │       └── error.interceptor.ts
│   │   ├── api/                       // thin typed API services
│   │   │   ├── analytics.api.ts
│   │   │   ├── catalog.api.ts
│   │   │   ├── orders.api.ts
│   │   │   └── fleet.api.ts
│   │   ├── shared/
│   │   │   ├── ui/                    // Spartan helm primitives (button, dialog, dropdown...)
│   │   │   ├── data-table/data-table.component.ts
│   │   │   ├── status-badge/status-badge.component.ts
│   │   │   ├── image-upload/image-upload.component.ts
│   │   │   ├── confirm-dialog/confirm-dialog.component.ts
│   │   │   └── utils/use-debounced.ts
│   │   ├── layout/
│   │   │   ├── admin-shell.component.ts   // sidebar + header + <router-outlet>
│   │   │   ├── admin-sidebar.component.ts
│   │   │   ├── header.component.ts
│   │   │   └── breadcrumbs.component.ts
│   │   ├── features/
│   │   │   ├── dashboard/
│   │   │   │   ├── dashboard.page.ts
│   │   │   │   ├── stat-card.component.ts
│   │   │   │   ├── revenue-chart.component.ts
│   │   │   │   └── recent-orders.component.ts
│   │   │   ├── products/
│   │   │   │   ├── products.page.ts
│   │   │   │   ├── product-editor.page.ts
│   │   │   │   └── variant-stock-matrix.component.ts
│   │   │   ├── orders/
│   │   │   │   ├── orders.page.ts
│   │   │   │   └── order-actions.component.ts
│   │   │   ├── dispatch/
│   │   │   │   ├── dispatch-map.page.ts
│   │   │   │   ├── fleet-tracking-map.component.ts
│   │   │   │   ├── courier-marker.ts          // DOM factory, not a component
│   │   │   │   ├── order-route.layer.ts
│   │   │   │   └── fleet-realtime.service.ts
│   │   │   ├── couriers/couriers.page.ts
│   │   │   ├── customers/customers.page.ts
│   │   │   └── settings/settings.page.ts
│   │   └── models/
│   │       ├── product.ts
│   │       ├── order.ts
│   │       └── courier.ts
│   ├── styles.css                     // Tailwind layers + design tokens
│   └── main.ts
```

---

## 4\. Core Feature Specifications

### 4.1 Feature 1: Live Dispatch & Fleet Tracking Map (`dispatch-map.page.ts`)

- **Geospatial view**: Mapbox GL JS, dark/monochrome style.  
- **Real-time fleet**:  
  - Connects to Supabase Realtime channel `fleet:telemetry`, event `location_update`.  
  - Couriers appear as directional pins showing vehicle type (Scooter/Van), speed and heading (`bearing`).  
  - Clicking a marker opens a drawer: current delivery, battery level, speed, destination address, dynamic ETA.  
- **One-click courier assignment**:  
  - Orders in `PAID` or `PROCESSING` that have no courier are highlighted on the map.  
  - "Assign" suggests the closest available courier. Distance is computed by the backend (PostGIS). The frontend never computes it.

**Realtime service (state lives in a signal):**

```ts
// features/dispatch/fleet-realtime.service.ts
import { Injectable, computed, signal, OnDestroy } from '@angular/core';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../../core/supabase.client';
import { CourierTelemetry } from '../../models/courier';

@Injectable({ providedIn: 'root' })
export class FleetRealtimeService implements OnDestroy {
  private channel: RealtimeChannel | null = null;
  private readonly _couriers = signal<Record<string, CourierTelemetry>>({});

  readonly couriers = this._couriers.asReadonly();
  readonly onlineCount = computed(() => Object.keys(this._couriers()).length);

  connect(): void {
    if (this.channel) return;
    this.channel = supabase
      .channel('fleet:telemetry')
      .on('broadcast', { event: 'location_update' }, ({ payload }) => {
        const update = payload as CourierTelemetry;
        this._couriers.update((prev) => ({ ...prev, [update.courierId]: update }));
      })
      .subscribe();
  }

  disconnect(): void {
    if (this.channel) {
      supabase.removeChannel(this.channel);
      this.channel = null;
    }
    this._couriers.set({});
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
```

**Map component:**

```ts
// features/dispatch/fleet-tracking-map.component.ts
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef,
  afterNextRender, effect, inject, viewChild,
} from '@angular/core';
import mapboxgl from 'mapbox-gl';
import { environment } from '../../../environments/environment';
import { FleetRealtimeService } from './fleet-realtime.service';
import { createCourierMarkerElement } from './courier-marker';

mapboxgl.accessToken = environment.mapboxToken;

@Component({
  selector: 'app-fleet-tracking-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full h-[calc(100vh-64px)]">
      <div #mapContainer class="w-full h-full"></div>
      <div class="absolute top-4 left-4 bg-white/90 backdrop-blur-md p-4 rounded-xl shadow-lg border border-neutral-200">
        <h3 class="font-semibold text-neutral-900">Active Fleet</h3>
        <p class="text-sm text-neutral-500">{{ fleet.onlineCount() }} Couriers Online</p>
      </div>
    </div>
  `,
})
export class FleetTrackingMapComponent {
  protected readonly fleet = inject(FleetRealtimeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');

  private map: mapboxgl.Map | null = null;
  private readonly markers = new Map<string, mapboxgl.Marker>();

  constructor() {
    afterNextRender(() => {
      this.map = new mapboxgl.Map({
        container: this.container().nativeElement,
        style: 'mapbox://styles/mapbox/dark-v11',
        center: [104.9282, 11.5564], // Phnom Penh hub
        zoom: 12,
      });
      this.map.addControl(new mapboxgl.NavigationControl(), 'top-right');
      this.fleet.connect();
    });

    // Re-sync markers whenever telemetry changes
    effect(() => {
      const couriers = this.fleet.couriers();
      if (!this.map) return;
      for (const c of Object.values(couriers)) this.upsertMarker(c);
    });

    this.destroyRef.onDestroy(() => {
      this.fleet.disconnect();
      this.markers.forEach((m) => m.remove());
      this.markers.clear();
      this.map?.remove();
    });
  }

  private upsertMarker(c: { courierId: string; latitude: number; longitude: number; bearing: number }): void {
    if (!this.map) return;
    let marker = this.markers.get(c.courierId);
    if (!marker) {
      marker = new mapboxgl.Marker({ element: createCourierMarkerElement(), rotationAlignment: 'map' })
        .setLngLat([c.longitude, c.latitude])
        .setRotation(c.bearing)
        .addTo(this.map);
      this.markers.set(c.courierId, marker);
    } else {
      marker.setLngLat([c.longitude, c.latitude]).setRotation(c.bearing);
    }
  }
}
```

> The `effect()` runs outside the map's lifecycle until `afterNextRender` creates the map. If telemetry arrives first, markers are created on the next signal change. The agent should also call a full sync once right after the map loads.

---

### 4.2 Feature 2: Product & Multi-Variant Stock Matrix (`products.page.ts`)

- Apparel needs strict variant modeling: Color, Hex Code, Size, SKU, Stock Quantity.  
- **Visual matrix**:  
  - Color swatches matching the Flutter app's `ProductColor`.  
  - Stock under 5 shows a red/amber "Low Stock" badge. Zero shows "Out of Stock".  
  - Inline stock editor. Edit the number in place, commit on blur or Enter.  
- The badge always reads the **saved** value from the server. It updates after the mutation succeeds, not while typing.

```ts
// features/products/variant-stock-matrix.component.ts
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ProductVariant } from '../../models/product';

@Component({
  selector: 'app-variant-stock-matrix',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border border-neutral-200 rounded-xl overflow-hidden bg-white">
      <table class="w-full text-left text-sm">
        <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-600 font-medium">
          <tr>
            <th class="py-3 px-4">Color</th>
            <th class="py-3 px-4">Size</th>
            <th class="py-3 px-4">SKU</th>
            <th class="py-3 px-4">Stock Available</th>
            <th class="py-3 px-4">Status</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-100">
          @for (v of variants(); track v.id) {
            <tr class="hover:bg-neutral-50/50">
              <td class="py-3 px-4">
                <div class="flex items-center gap-2">
                  <span class="w-4 h-4 rounded-full border border-neutral-300" [style.backgroundColor]="v.colorHex"></span>
                  <span>{{ v.colorName }}</span>
                </div>
              </td>
              <td class="py-3 px-4 font-mono font-medium">{{ v.size }}</td>
              <td class="py-3 px-4 text-neutral-500 font-mono text-xs">{{ v.sku }}</td>
              <td class="py-3 px-4 w-32">
                <input
                  type="number" min="0" step="1"
                  class="h-8 w-full rounded-md border border-neutral-300 px-2 font-mono"
                  [value]="v.stockQuantity"
                  (change)="commit(v, $event)"
                  (keydown.enter)="$any($event.target).blur()" />
              </td>
              <td class="py-3 px-4">
                @if (v.stockQuantity <= 0) {
                  <span class="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">Out of Stock</span>
                } @else if (v.stockQuantity < 5) {
                  <span class="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">Low Stock ({{ v.stockQuantity }})</span>
                } @else {
                  <span class="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-700">In Stock</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class VariantStockMatrixComponent {
  readonly variants = input.required<ProductVariant[]>();
  readonly stockChange = output<{ variantId: string; newStock: number }>();

  protected commit(v: ProductVariant, event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const parsed = Math.max(0, Math.floor(Number(raw)));
    const newStock = Number.isFinite(parsed) ? parsed : 0;
    if (newStock !== v.stockQuantity) {
      this.stockChange.emit({ variantId: v.id, newStock });
    }
  }
}
```

---

### 4.3 Feature 3: Order State Transition Pipeline (`orders.page.ts`)

Strict state machine. The UI only shows the actions allowed for the current state. The backend re-validates every transition.

| Current state | Admin action | Next state |
| :---- | :---- | :---- |
| `PAYMENT_PENDING` | Verify | `PAID` |
| `PAYMENT_PENDING` | Cancel | `CANCELLED` |
| `PAID` | Mark as Processing | `PROCESSING` |
| `PROCESSING` | Assign Courier | `DISPATCHED` (activates live map tracking) |
| `DISPATCHED` | Open Live Tracker (link) | none |
| `DELIVERED` | none | Archived into Completed Orders |

```ts
// models/order.ts
export type OrderStatus =
  | 'PAYMENT_PENDING' | 'PAID' | 'PROCESSING'
  | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';

export const ORDER_TRANSITIONS: Record<OrderStatus, { label: string; to: OrderStatus }[]> = {
  PAYMENT_PENDING: [
    { label: 'Verify', to: 'PAID' },
    { label: 'Cancel', to: 'CANCELLED' },
  ],
  PAID: [{ label: 'Mark as Processing', to: 'PROCESSING' }],
  PROCESSING: [{ label: 'Assign Courier', to: 'DISPATCHED' }],
  DISPATCHED: [],
  DELIVERED: [],
  CANCELLED: [],
};
```

---

## 5\. Server State with TanStack Query

```ts
// features/orders/orders.page.ts (excerpt)
import { injectQuery, injectMutation, injectQueryClient } from '@tanstack/angular-query-experimental';
import { OrdersApi } from '../../api/orders.api';

export class OrdersPage {
  private readonly api = inject(OrdersApi);
  private readonly qc = injectQueryClient();

  protected readonly status = signal<OrderStatus | 'ALL'>('ALL');
  protected readonly page = signal(0);

  protected readonly orders = injectQuery(() => ({
    queryKey: ['orders', this.status(), this.page()],
    queryFn: () => this.api.list({ status: this.status(), page: this.page() }),
  }));

  protected readonly transition = injectMutation(() => ({
    mutationFn: (v: { id: string; to: OrderStatus }) => this.api.transition(v.id, v.to),
    onSuccess: () => this.qc.invalidateQueries({ queryKey: ['orders'] }),
  }));
}
```

Rules: query keys are arrays starting with the resource name. Mutations invalidate by resource name. Never copy server data into local signals.

---

## 6\. HTTP Layer (replaces Axios client)

```ts
// core/http/auth.interceptor.ts
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { environment } from '../../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiBaseUrl)) return next(req); // never leak token to other hosts
  const auth = inject(AuthService);
  return from(auth.getAccessToken()).pipe(
    switchMap((token) =>
      next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req),
    ),
  );
};
```

```ts
// core/http/error.interceptor.ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        void auth.signOut().then(() => router.navigate(['/login']));
      } else if (err.status === 403) {
        void router.navigate(['/unauthorized']);
      }
      return throwError(() => err);
    }),
  );
};
```

```ts
// app.config.ts (excerpt)
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideTanStackQuery(new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } })),
    provideEchartsCore({ echarts }),
  ],
};
```

`environment.apiBaseUrl` defaults to `http://localhost:8080/api/v1` in development.

---

## 7\. Security & Role Guards

> \[\!WARNING\] The original spec read the role from `user_metadata`. Users can edit `user_metadata` themselves. The role check must use **`app_metadata` only**. This is a UX guard. The Spring Boot API still enforces `ROLE_ADMIN` on every `/api/v1/admin/*` call.

```ts
// core/auth/auth.service.ts
import { Injectable, computed, signal } from '@angular/core';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../supabase.client';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _session = signal<Session | null>(null);
  readonly session = this._session.asReadonly();
  readonly isAdmin = computed(() => {
    const role = this._session()?.user.app_metadata?.['role'];
    return role === 'ADMIN' || role === 'ROLE_ADMIN';
  });

  /** Resolves once the initial session is loaded. Guards await this. */
  readonly ready: Promise<void>;

  constructor() {
    this.ready = supabase.auth.getSession().then(({ data }) => this._session.set(data.session));
    supabase.auth.onAuthStateChange((_event, session) => this._session.set(session));
  }

  async getAccessToken(): Promise<string | null> {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  signOut(): Promise<unknown> {
    return supabase.auth.signOut();
  }
}
```

```ts
// core/auth/admin.guard.ts
import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.session()) return router.createUrlTree(['/login']);
  return auth.isAdmin() ? true : router.createUrlTree(['/unauthorized']);
};
```

```ts
// app.routes.ts
export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./core/auth/login.page').then(m => m.LoginPage) },
  { path: 'unauthorized', loadComponent: () => import('./core/auth/unauthorized.page').then(m => m.UnauthorizedPage) },
  {
    path: '',
    canActivate: [adminGuard],
    loadComponent: () => import('./layout/admin-shell.component').then(m => m.AdminShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard.page').then(m => m.DashboardPage) },
      { path: 'products', loadComponent: () => import('./features/products/products.page').then(m => m.ProductsPage) },
      { path: 'products/new', loadComponent: () => import('./features/products/product-editor.page').then(m => m.ProductEditorPage) },
      { path: 'products/:id', loadComponent: () => import('./features/products/product-editor.page').then(m => m.ProductEditorPage) },
      { path: 'orders', loadComponent: () => import('./features/orders/orders.page').then(m => m.OrdersPage) },
      { path: 'dispatch', loadComponent: () => import('./features/dispatch/dispatch-map.page').then(m => m.DispatchMapPage) },
      { path: 'couriers', loadComponent: () => import('./features/couriers/couriers.page').then(m => m.CouriersPage) },
      { path: 'customers', loadComponent: () => import('./features/customers/customers.page').then(m => m.CustomersPage) },
      { path: 'settings', loadComponent: () => import('./features/settings/settings.page').then(m => m.SettingsPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
```

---

## 8\. Environment Configuration

```ts
// src/environments/environment.ts
export const environment = {
  production: true,
  apiBaseUrl: 'https://api.example.com/api/v1',
  supabaseUrl: 'https://<project>.supabase.co',
  supabaseAnonKey: '<anon-key>',
  mapboxToken: '<public-mapbox-token>',
};
```

Only public keys go in the frontend. Never put the Supabase service-role key here.

---

## 9\. Fixes Made to the Original Spec

| \# | Original issue | Fix in this version |
| :---- | :---- | :---- |
| 1 | Role read from `user_metadata` (user-editable). | `app_metadata` only. Backend still enforces. |
| 2 | Marker rotation did `el.style.transform += rotate(...)`. It stacks on every update and breaks Mapbox positioning. | Use `Marker.setRotation(bearing)` with `rotationAlignment: 'map'`. |
| 3 | Stock input used `defaultValue`. The badge could disagree with the field. | Controlled `[value]`, commit on blur/Enter, badge reads saved server value. |
| 4 | Stock `onChange` fired a call on every keystroke. | Commit once per edit. |
| 5 | Axios attached the token to every request. | Interceptor only attaches it to `apiBaseUrl` requests. |
| 6 | Guard checked once in `useEffect` and ignored session changes. | Guard awaits `AuthService.ready`, and session is a live signal. |
| 7 | Realtime channel had no cleanup if the page left early. | `DestroyRef` \+ service `disconnect()`. |
| 8 | Order flow had no `CANCELLED` terminal state in the machine. | Added explicitly. Confirm with backend. |

