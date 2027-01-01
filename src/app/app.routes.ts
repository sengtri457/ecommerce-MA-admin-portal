import { Routes } from '@angular/router';
import { adminGuard } from './core/auth/admin.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./core/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'auth/callback',
    loadComponent: () => import('./core/auth/auth-callback.page').then((m) => m.AuthCallbackPage),
  },
  {
    path: 'unauthorized',
    loadComponent: () => import('./core/auth/unauthorized.page').then((m) => m.UnauthorizedPage),
  },
  {
    path: '',
    canActivate: [adminGuard],
    loadComponent: () => import('./layout/admin-shell.component').then((m) => m.AdminShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'products',
        loadComponent: () => import('./features/products/products.page').then((m) => m.ProductsPage),
      },
      {
        path: 'products/new',
        loadComponent: () => import('./features/products/product-editor.page').then((m) => m.ProductEditorPage),
      },
      {
        path: 'products/:id',
        loadComponent: () => import('./features/products/product-editor.page').then((m) => m.ProductEditorPage),
      },
      {
        path: 'products/:id/edit',
        loadComponent: () => import('./features/products/product-editor.page').then((m) => m.ProductEditorPage),
      },
      {
        path: 'categories',
        loadComponent: () => import('./features/categories/categories.page').then((m) => m.CategoriesPage),
      },
      {
        path: 'inventory',
        loadComponent: () => import('./features/inventory/inventory.page').then((m) => m.InventoryPage),
      },
      {
        path: 'orders',
        loadComponent: () => import('./features/orders/orders.page').then((m) => m.OrdersPage),
      },
      {
        path: 'payments',
        loadComponent: () => import('./features/payments/payments.page').then((m) => m.PaymentsPage),
      },
      {
        path: 'refunds',
        loadComponent: () => import('./features/refunds/refunds.page').then((m) => m.RefundsPage),
      },
      { path: 'dispatch', redirectTo: 'dashboard' },
      { path: 'couriers', redirectTo: 'dashboard' },
      {
        path: 'customers',
        loadComponent: () => import('./features/customers/customers.page').then((m) => m.CustomersPage),
      },
      {
        path: 'promotions',
        loadComponent: () => import('./features/promotions/promotions.page').then((m) => m.PromotionsPage),
      },
      {
        path: 'banners',
        loadComponent: () => import('./features/banners/banners.page').then((m) => m.BannersPage),
      },
      {
        path: 'reviews',
        loadComponent: () => import('./features/reviews/reviews.page').then((m) => m.ReviewsPage),
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
