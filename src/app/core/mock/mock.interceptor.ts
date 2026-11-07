import { HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, delay, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MockDbService } from './mock-db.service';
import { OrderStatus } from '../../models/order';
import { Product } from '../../models/product';

export const mockInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
  if (!environment.useMockData || !req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }

  const mockDb = inject(MockDbService);
  const path = req.url.slice(environment.apiBaseUrl.length);
  const method = req.method;

  // --- ORDERS ---

  // 1. GET /admin/orders
  if (method === 'GET' && path === '/admin/orders') {
    const status = req.params.get('status');
    const page = req.params.has('page') ? Number(req.params.get('page')) : 0;
    const size = req.params.has('size') ? Number(req.params.get('size')) : 10;
    const search = req.params.get('search');

    const result = mockDb.getOrders({ status, page, size, search });
    return of(new HttpResponse({ status: 200, body: result })).pipe(delay(150));
  }

  // 2. GET /admin/orders/:id/courier-suggestions
  const suggestionsMatch = path.match(/^\/admin\/orders\/([^/]+)\/courier-suggestions$/);
  if (method === 'GET' && suggestionsMatch) {
    const orderId = suggestionsMatch[1];
    const suggestions = mockDb.getCourierSuggestions(orderId);
    return of(new HttpResponse({ status: 200, body: suggestions })).pipe(delay(150));
  }

  // 3. POST /admin/orders/:id/assign-courier
  const assignMatch = path.match(/^\/admin\/orders\/([^/]+)\/assign-courier$/);
  if (method === 'POST' && assignMatch) {
    const orderId = assignMatch[1];
    const body = req.body as { courierId: string };
    const updated = mockDb.assignCourier(orderId, body.courierId);
    return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
  }

  // 4. POST /admin/orders/:id/transition
  const transitionMatch = path.match(/^\/admin\/orders\/([^/]+)\/transition$/);
  if (method === 'POST' && transitionMatch) {
    const orderId = transitionMatch[1];
    const body = req.body as { to: OrderStatus };
    const updated = mockDb.transitionOrder(orderId, body.to);
    return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
  }

  // 5. GET /admin/orders/:id
  const orderByIdMatch = path.match(/^\/admin\/orders\/([^/]+)$/);
  if (method === 'GET' && orderByIdMatch) {
    const orderId = orderByIdMatch[1];
    const order = mockDb.getOrderById(orderId);
    if (!order) {
      return of(new HttpResponse({ status: 404, body: { message: 'Order not found' } })).pipe(delay(150));
    }
    return of(new HttpResponse({ status: 200, body: order })).pipe(delay(150));
  }

  // --- PRODUCTS & VARIANTS ---

  // 6. PATCH /admin/variants/:id/stock
  const variantStockMatch = path.match(/^\/admin\/variants\/([^/]+)\/stock$/);
  if (method === 'PATCH' && variantStockMatch) {
    const variantId = variantStockMatch[1];
    const body = req.body as { stockQuantity: number };
    try {
      const updated = mockDb.updateVariantStock(variantId, body.stockQuantity);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 7. GET /admin/products
  if (method === 'GET' && path === '/admin/products') {
    const page = req.params.has('page') ? Number(req.params.get('page')) : 0;
    const size = req.params.has('size') ? Number(req.params.get('size')) : 10;
    const search = req.params.get('search');
    const category = req.params.get('category');

    const result = mockDb.getProducts({ page, size, search, category });
    return of(new HttpResponse({ status: 200, body: result })).pipe(delay(150));
  }

  // 8. POST /admin/products
  if (method === 'POST' && path === '/admin/products') {
    const body = req.body as Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;
    const created = mockDb.createProduct(body);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  // 9. GET /admin/products/:id
  const productByIdMatch = path.match(/^\/admin\/products\/([^/]+)$/);
  if (method === 'GET' && productByIdMatch) {
    const productId = productByIdMatch[1];
    const prod = mockDb.getProductById(productId);
    if (!prod) {
      return of(new HttpResponse({ status: 404, body: { message: 'Product not found' } })).pipe(delay(150));
    }
    return of(new HttpResponse({ status: 200, body: prod })).pipe(delay(150));
  }

  // 10. PUT /admin/products/:id
  if (method === 'PUT' && productByIdMatch) {
    const productId = productByIdMatch[1];
    const body = req.body as Partial<Product>;
    try {
      const updated = mockDb.updateProduct(productId, body);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // --- ANALYTICS ---

  // 11. GET /admin/analytics/summary
  if (method === 'GET' && path === '/admin/analytics/summary') {
    const summary = mockDb.getAnalyticsSummary();
    return of(new HttpResponse({ status: 200, body: summary })).pipe(delay(150));
  }

  // 12. GET /admin/analytics/revenue
  if (method === 'GET' && path === '/admin/analytics/revenue') {
    const rawRange = req.params.get('range') || '30d';
    const range = (rawRange === '7d' || rawRange === '90d' ? rawRange : '30d') as '7d' | '30d' | '90d';
    const series = mockDb.getRevenueSeries(range);
    return of(new HttpResponse({ status: 200, body: series })).pipe(delay(150));
  }

  // Default passthrough if endpoint not handled in mock
  return next(req);
};
