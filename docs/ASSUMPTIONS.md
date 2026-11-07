# Project Assumptions & Technical Decisions Log

This document records all architectural decisions, package version selections, API assumptions, and open questions across the implementation phases of the **MA E-Commerce Admin Portal**.

---

## 1. Tooling & Workspace Structure

- **Angular Version**: Angular 21.1.2 with Node v22.21.0.
- **Root Directory Workspace**: Scaffolding was initialized directly at the repository root (`ecommerce-MA-admin-portal`) instead of nested under a subfolder, allowing root-level `package.json`, `angular.json`, `docs/`, and `contribution.md` to remain unified.
- **Naming Convention Style**: `--file-name-style-guide=2016` is enforced to ensure filenames align strictly with the specification (`*.component.ts`, `*.page.ts`, `*.service.ts`, `*.guard.ts`, `*.api.ts`).
- **Test Runner**: Angular 21 `@angular/build:unit-test` runner utilizing Vitest with `jsdom`. All unit tests use Vitest assertion and spy APIs (`vi.fn()`, `vi.spyOn()`).

---

## 2. Dependencies & Version Alignments

- **`ngx-echarts`**: Pin to `^21.0.0` because `ngx-echarts@22.0.0` enforces peer dependency `@angular/core@>=22.0.0`.
- **ECharts Lazy Loading**: `provideEchartsCore({ echarts: () => import('echarts') })` is used in `app.config.ts` to keep the initial bundle lightweight and load ECharts dynamically only when chart components render.
- **Tailwind CSS**: Tailwind CSS v4 (`@tailwindcss/postcss`) with CSS-first configuration and `@import "tailwindcss";` in `src/styles.css`.
- **Mapbox GL CSS**: Included via `@import "mapbox-gl/dist/mapbox-gl.css";` in `src/styles.css`.

---

## 3. Environment & Security

- **Supabase Credentials**: Configured with placeholders in `src/environments/environment.ts` and `src/environments/environment.development.ts`. Real keys should be supplied prior to production deployment.
- **Role Verification**: `AuthService.isAdmin` strictly checks `session.user.app_metadata.role` (`ADMIN` or `ROLE_ADMIN`) and never reads `user_metadata`.
- **Token Protection**: `authInterceptor` inspects destination URLs and only attaches `Authorization: Bearer <token>` when `req.url.startsWith(environment.apiBaseUrl)`, preventing any credential leakage to Mapbox GL or external endpoints.

---

## 4. API Assumptions (Phase 0 -> Phase 2-6)

| Method | Path | Intended Consumer | Status / Note |
| :--- | :--- | :--- | :--- |
| GET | `/admin/analytics/summary` | Dashboard KPI cards | To be mapped in Phase 5 |
| GET | `/admin/analytics/revenue?range=` | Revenue chart | To be mapped in Phase 5 |
| GET | `/admin/products` | Product catalog table | To be mapped in Phase 3 |
| POST / PUT | `/admin/products[/{id}]` | Product editor | To be mapped in Phase 3 |
| PATCH | `/admin/variants/{id}/stock` | Variant Stock Matrix | To be mapped in Phase 3 |
| GET | `/admin/orders?status=&page=` | Orders table | To be mapped in Phase 2 |
| POST | `/admin/orders/{id}/transition` | Order state pipeline | To be mapped in Phase 2 |
| GET | `/admin/orders/{id}/courier-suggestions` | Dispatch map | To be mapped in Phase 4 |
| POST | `/admin/orders/{id}/assign-courier` | Dispatch map | To be mapped in Phase 4 |
| GET | `/admin/couriers` | Courier fleet list | To be mapped in Phase 6 |
| GET | `/admin/customers` | Customer directory | To be mapped in Phase 6 |
