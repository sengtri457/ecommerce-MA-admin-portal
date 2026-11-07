import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { OrdersApi } from './orders.api';
import { environment } from '../../environments/environment';
import { Order, OrderStatus } from '../models/order';

describe('OrdersApi', () => {
  let service: OrdersApi;
  let httpMock: HttpTestingController;

  const mockOrder: Order = {
    id: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    customerName: 'Bopha Vorn',
    customerPhone: '+855 12 887 766',
    deliveryAddress: '#45 St 214, Daun Penh, Phnom Penh',
    totalAmount: 48.5,
    status: 'PAYMENT_PENDING',
    items: [],
    createdAt: '2026-11-07T12:30:00Z',
    updatedAt: '2026-11-07T12:30:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [OrdersApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(OrdersApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() should request orders with query params', async () => {
    const promise = service.list({ status: 'PAYMENT_PENDING', page: 0, size: 10 });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/orders` &&
        r.params.get('status') === 'PAYMENT_PENDING' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '10'
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      content: [mockOrder],
      totalElements: 1,
      totalPages: 1,
      size: 10,
      number: 0,
    });

    const res = await promise;
    expect(res.content.length).toBe(1);
    expect(res.content[0].orderNumber).toBe('ORD-2026-1001');
  });

  it('getById() should fetch single order', async () => {
    const promise = service.getById('ord-1001');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/orders/ord-1001`);
    expect(req.request.method).toBe('GET');
    req.flush(mockOrder);

    const res = await promise;
    expect(res.id).toBe('ord-1001');
  });

  it('transition() should post status change', async () => {
    const promise = service.transition('ord-1001', 'PAID');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/orders/ord-1001/transition`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ to: 'PAID' });

    req.flush({ ...mockOrder, status: 'PAID' });

    const res = await promise;
    expect(res.status).toBe('PAID');
  });

  it('getCourierSuggestions() should fetch nearby couriers', async () => {
    const promise = service.getCourierSuggestions('ord-1001');

    const req = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/orders/ord-1001/courier-suggestions`
    );
    expect(req.request.method).toBe('GET');
    req.flush([
      {
        id: 'cour-1',
        name: 'Sokha Chan',
        phone: '+855 12 345 678',
        vehicleType: 'SCOOTER',
        plateNumber: '1AB-2345',
        activeShift: true,
        batteryPercent: 88,
        currentLatitude: 11.5585,
        currentLongitude: 104.9255,
        distanceKm: 1.4,
        estimatedArrivalMinutes: 6,
      },
    ]);

    const res = await promise;
    expect(res.length).toBe(1);
    expect(res[0].name).toBe('Sokha Chan');
  });

  it('assignCourier() should post assigned courierId', async () => {
    const promise = service.assignCourier('ord-1001', 'cour-1');

    const req = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/orders/ord-1001/assign-courier`
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ courierId: 'cour-1' });

    req.flush({ ...mockOrder, status: 'DISPATCHED', courierId: 'cour-1' });

    const res = await promise;
    expect(res.status).toBe('DISPATCHED');
    expect(res.courierId).toBe('cour-1');
  });
});
