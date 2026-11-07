import { HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, delay, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MockDbService } from './mock-db.service';
import { OrderStatus } from '../../models/order';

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

  // Default passthrough if endpoint not handled in mock
  return next(req);
};
