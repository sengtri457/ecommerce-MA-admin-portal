import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../environments/environment';
import { AdminUser } from '../models/customer';
import { CustomersApi } from './customers.api';

describe('CustomersApi', () => {
  let service: CustomersApi;
  let httpMock: HttpTestingController;

  const mockUser: AdminUser = {
    id: 'user-uuid-001',
    email: 'bopha.vorn@example.com',
    fullName: 'Bopha Vorn',
    phoneNumber: '+855 12 887 766',
    avatarUrl: null,
    tier: 'GOLD',
    role: 'ROLE_CUSTOMER',
    active: true,
    ordersCount: null,
    wishlistCount: null,
    addressesCount: null,
    createdAt: '2026-09-01T10:00:00Z',
    updatedAt: '2026-11-01T10:00:00Z',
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

  it('list() calls GET /admin/users with verified filters and normalizes PaginationResponse', async () => {
    const promise = service.list({
      role: 'ROLE_CUSTOMER',
      searchTerm: 'Bopha',
      active: true,
      page: 0,
      size: 20,
      sort: 'createdAt,desc',
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/users` &&
        r.params.get('role') === 'ROLE_CUSTOMER' &&
        r.params.get('searchTerm') === 'Bopha' &&
        r.params.get('active') === 'true' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '20' &&
        r.params.get('sort') === 'createdAt,desc',
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Users retrieved successfully',
      timestamp: '2026-11-05T10:00:00Z',
      page: 1,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
      empty: false,
      hasNext: false,
      hasPrevious: false,
      payload: [mockUser],
    });

    const res = await promise;
    expect(res.content).toEqual([mockUser]);
    expect(res.number).toBe(0);
    expect(res.totalElements).toBe(1);
  });

  it('getById() calls GET /admin/users/{userId} and unwraps SuccessResponse<AdminUser>', async () => {
    const promise = service.getById('user-uuid-001');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/users/user-uuid-001`);
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'User retrieved successfully',
      timestamp: '2026-11-05T10:00:00Z',
      payload: mockUser,
    });

    const res = await promise;
    expect(res.id).toBe('user-uuid-001');
    expect(res.fullName).toBe('Bopha Vorn');
  });

  it('updateRole() sends PATCH /admin/users/{userId}/role and unwraps updated AdminUser', async () => {
    const promise = service.updateRole('user-uuid-001', {
      role: 'ROLE_STAFF',
      reason: '  Promoted to store operations  ',
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/users/user-uuid-001/role`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      role: 'ROLE_STAFF',
      reason: 'Promoted to store operations',
    });

    req.flush({
      statusCode: 200,
      message: 'User role updated successfully',
      timestamp: '2026-11-05T10:05:00Z',
      payload: { ...mockUser, role: 'ROLE_STAFF' },
    });

    const res = await promise;
    expect(res.role).toBe('ROLE_STAFF');
  });

  it('updateStatus() sends PATCH /admin/users/{userId}/status and unwraps updated AdminUser', async () => {
    const promise = service.updateStatus('user-uuid-001', {
      active: false,
      reason: 'Fraud investigation',
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/users/user-uuid-001/status`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      active: false,
      reason: 'Fraud investigation',
    });

    req.flush({
      statusCode: 200,
      message: 'User status updated successfully',
      timestamp: '2026-11-05T10:06:00Z',
      payload: { ...mockUser, active: false },
    });

    const res = await promise;
    expect(res.active).toBe(false);
  });
});
