import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MockDbService } from './mock-db.service';
import { OrderStatus } from '../../models/order';
import { Product } from '../../models/product';
import { VehicleType } from '../../models/courier';
import { StoreProfile } from '../../models/settings';

export const mockInterceptor: HttpInterceptorFn = (req, next) => {
  // If mock mode is turned off, forward directly to real backend
  if (!environment.useMockData) {
    return next(req);
  }

  // Only intercept requests directed to our Admin API base URL
  if (!req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }

  const mockDb = inject(MockDbService);
  const method = req.method;
  const path = req.url.slice(environment.apiBaseUrl.length);

  // --- ORDERS ---

  // 1. GET /admin/orders
  if (method === 'GET' && path === '/admin/orders') {
    const status = req.params.get('status') || undefined;
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 10;
    const search = req.params.get('search') || undefined;

    const result = mockDb.getOrders({ status, page, size, search });
    return of(new HttpResponse({ status: 200, body: result })).pipe(delay(150));
  }

  // 2. GET /admin/orders/:id/courier-suggestions
  const courierSugMatch = path.match(/^\/admin\/orders\/([^/]+)\/courier-suggestions$/);
  if (method === 'GET' && courierSugMatch) {
    const orderId = courierSugMatch[1];
    try {
      const suggestions = mockDb.getCourierSuggestions(orderId);
      return of(new HttpResponse({ status: 200, body: suggestions })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 3. POST /admin/orders/:id/assign-courier
  const assignMatch = path.match(/^\/admin\/orders\/([^/]+)\/assign-courier$/);
  if (method === 'POST' && assignMatch) {
    const orderId = assignMatch[1];
    const body = req.body as { courierId: string };
    try {
      const updated = mockDb.assignCourier(orderId, body.courierId);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 400, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 4. POST /admin/orders/:id/transition
  const transitionMatch = path.match(/^\/admin\/orders\/([^/]+)\/transition$/);
  if (method === 'POST' && transitionMatch) {
    const orderId = transitionMatch[1];
    const body = req.body as { to: OrderStatus };
    try {
      const updated = mockDb.transitionOrder(orderId, body.to);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 400, body: { message: e.message } })).pipe(delay(150));
    }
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
      const result = mockDb.updateVariantStock(variantId, body.stockQuantity);
      return of(new HttpResponse({ status: 200, body: result.variant })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 7. GET /admin/products
  if (method === 'GET' && path === '/admin/products') {
    const category = req.params.get('category') || undefined;
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 10;
    const search = req.params.get('search') || undefined;

    const result = mockDb.getProducts({ category, page, size, search });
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

  // --- TAXONOMY ---
  if (method === 'GET' && path === '/admin/taxonomy/tree') {
    const tree = mockDb.getTaxonomyTree();
    return of(new HttpResponse({ status: 200, body: tree })).pipe(delay(150));
  }

  if (method === 'POST' && path === '/admin/taxonomy/categories') {
    const body = req.body as { deptId: string; name: string };
    const created = mockDb.createCategory(body.deptId, body.name);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  if (method === 'POST' && path === '/admin/taxonomy/subcategories') {
    const body = req.body as { catId: string; name: string };
    const created = mockDb.createSubcategory(body.catId, body.name);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  // --- PROMOTIONS ---
  if (method === 'GET' && path === '/admin/promotions') {
    const list = mockDb.getPromotions();
    return of(new HttpResponse({ status: 200, body: list })).pipe(delay(150));
  }

  if (method === 'POST' && path === '/admin/promotions') {
    const body = req.body as any;
    const created = mockDb.createPromotion(body);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  const promoToggleMatch = path.match(/^\/admin\/promotions\/([^/]+)\/toggle$/);
  if (method === 'PATCH' && promoToggleMatch) {
    const promoId = promoToggleMatch[1];
    try {
      const updated = mockDb.togglePromotion(promoId);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  const promoDeleteMatch = path.match(/^\/admin\/promotions\/([^/]+)$/);
  if (method === 'DELETE' && promoDeleteMatch) {
    const promoId = promoDeleteMatch[1];
    mockDb.deletePromotion(promoId);
    return of(new HttpResponse({ status: 204 })).pipe(delay(150));
  }

  // --- REVIEWS ---
  if (method === 'GET' && path === '/admin/reviews') {
    const status = req.params.get('status') || undefined;
    const list = mockDb.getReviews(status);
    return of(new HttpResponse({ status: 200, body: list })).pipe(delay(150));
  }

  const reviewStatusMatch = path.match(/^\/admin\/reviews\/([^/]+)\/status$/);
  if (method === 'PATCH' && reviewStatusMatch) {
    const reviewId = reviewStatusMatch[1];
    const body = req.body as { status: any };
    try {
      const updated = mockDb.moderateReview(reviewId, body.status);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // --- COURIERS ---

  // 13. PATCH /admin/couriers/:id/shift
  const courierShiftMatch = path.match(/^\/admin\/couriers\/([^/]+)\/shift$/);
  if (method === 'PATCH' && courierShiftMatch) {
    const courierId = courierShiftMatch[1];
    const body = req.body as { activeShift: boolean };
    try {
      const updated = mockDb.toggleCourierShift(courierId, body.activeShift);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 14. GET /admin/couriers
  if (method === 'GET' && path === '/admin/couriers') {
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 10;
    const search = req.params.get('search') || undefined;
    const shift = (req.params.get('shift') as 'ON' | 'OFF' | 'ALL') || 'ALL';
    const vehicleType = (req.params.get('vehicleType') as VehicleType | 'ALL') || 'ALL';

    const result = mockDb.getCouriersPaged({ page, size, search, shift, vehicleType });
    return of(new HttpResponse({ status: 200, body: result })).pipe(delay(150));
  }

  // 15. POST /admin/couriers
  if (method === 'POST' && path === '/admin/couriers') {
    const body = req.body as { name: string; phone: string; vehicleType: VehicleType; plateNumber: string };
    const created = mockDb.createCourier(body);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  // --- CUSTOMERS ---

  // 16. GET /admin/customers/:id
  const customerByIdMatch = path.match(/^\/admin\/customers\/([^/]+)$/);
  if (method === 'GET' && customerByIdMatch) {
    const customerId = customerByIdMatch[1];
    try {
      const detail = mockDb.getCustomerById(customerId);
      return of(new HttpResponse({ status: 200, body: detail })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 17. GET /admin/customers
  if (method === 'GET' && path === '/admin/customers') {
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 10;
    const search = req.params.get('search') || undefined;

    const result = mockDb.getCustomers({ page, size, search });
    return of(new HttpResponse({ status: 200, body: result })).pipe(delay(150));
  }

  // --- SETTINGS ---

  // 18. GET & PUT /admin/settings/profile
  if (method === 'GET' && path === '/admin/settings/profile') {
    const profile = mockDb.getStoreProfile();
    return of(new HttpResponse({ status: 200, body: profile })).pipe(delay(150));
  }
  if (method === 'PUT' && path === '/admin/settings/profile') {
    const body = req.body as Partial<StoreProfile>;
    const updated = mockDb.updateStoreProfile(body);
    return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
  }

  // 19. POST /admin/settings/api-keys/:id/reveal
  const keyRevealMatch = path.match(/^\/admin\/settings\/api-keys\/([^/]+)\/reveal$/);
  if (method === 'POST' && keyRevealMatch) {
    const keyId = keyRevealMatch[1];
    try {
      const revealed = mockDb.revealApiKeySecret(keyId);
      return of(new HttpResponse({ status: 200, body: revealed })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 20. DELETE /admin/settings/api-keys/:id
  const keyDeleteMatch = path.match(/^\/admin\/settings\/api-keys\/([^/]+)$/);
  if (method === 'DELETE' && keyDeleteMatch) {
    const keyId = keyDeleteMatch[1];
    mockDb.revokeApiKey(keyId);
    return of(new HttpResponse({ status: 204 })).pipe(delay(150));
  }

  // 21. GET & POST /admin/settings/api-keys
  if (method === 'GET' && path === '/admin/settings/api-keys') {
    const keys = mockDb.getApiKeys();
    return of(new HttpResponse({ status: 200, body: keys })).pipe(delay(150));
  }
  if (method === 'POST' && path === '/admin/settings/api-keys') {
    const body = req.body as { name: string };
    const created = mockDb.createApiKey(body.name);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  // 22. Webhooks
  if (method === 'GET' && path === '/admin/settings/webhooks') {
    const hooks = mockDb.getWebhooks();
    return of(new HttpResponse({ status: 200, body: hooks })).pipe(delay(150));
  }
  if (method === 'POST' && path === '/admin/settings/webhooks') {
    const body = req.body as { url: string; events: string[] };
    const created = mockDb.createWebhook(body);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }
  const hookActiveMatch = path.match(/^\/admin\/settings\/webhooks\/([^/]+)\/active$/);
  if (method === 'PATCH' && hookActiveMatch) {
    const hookId = hookActiveMatch[1];
    const body = req.body as { active: boolean };
    try {
      const updated = mockDb.toggleWebhookActive(hookId, body.active);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }
  const hookDeleteMatch = path.match(/^\/admin\/settings\/webhooks\/([^/]+)$/);
  if (method === 'DELETE' && hookDeleteMatch) {
    const hookId = hookDeleteMatch[1];
    mockDb.deleteWebhook(hookId);
    return of(new HttpResponse({ status: 204 })).pipe(delay(150));
  }

  // Default passthrough if endpoint not handled in mock
  return next(req);
};
