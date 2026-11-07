import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CustomersApi } from './customers.api';
import { environment } from '../../environments/environment';
import { Customer, CustomerDetail } from '../models/customer';
import { PagedResponse } from '../models/pagination';

describe('CustomersApi', () => {
  let service: CustomersApi;
  let httpMock: HttpTestingController;

  const mockCustomer: Customer = {
    id: 'cust-001',
    name: 'Sokha Chan',
    email: 'sokha.chan@example.com',
    phone: '+855 12 345 678',
    totalOrders: 6,
    lifetimeSpend: 312.5,
    createdAt: '2026-08-14T08:30:00Z',
  };

  const mockDetail: CustomerDetail = {
    ...mockCustomer,
    recentOrders: [
      {
        id: 'ord-1001',
        orderNumber: 'ORD-2026-1001',
        totalAmount: 48.5,
        status: 'PAID',
        createdAt: '2026-11-07T12:00:00Z',
      },
    ],
  };

  const mockPaged: PagedResponse<Customer> = {
    content: [mockCustomer],
    totalElements: 1,
    totalPages: 1,
    size: 10,
    number: 0,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CustomersApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(CustomersApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() sends query params and returns paged customers', async () => {
    const promise = service.list({ page: 0, size: 10, search: 'Sokha' });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/customers` &&
        r.params.get('search') === 'Sokha' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '10'
    );
    expect(req.request.method).toBe('GET');
    req.flush(mockPaged);

    const res = await promise;
    expect(res).toEqual(mockPaged);
  });

  it('getById() retrieves customer details and orders', async () => {
    const promise = service.getById('cust-001');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/customers/cust-001`);
    expect(req.request.method).toBe('GET');
    req.flush(mockDetail);

    const res = await promise;
    expect(res.id).toBe('cust-001');
    expect(res.recentOrders.length).toBe(1);
  });
});
