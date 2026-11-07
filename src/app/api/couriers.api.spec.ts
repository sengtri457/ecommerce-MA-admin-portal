import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CouriersApi } from './couriers.api';
import { environment } from '../../environments/environment';
import { Courier } from '../models/courier';
import { PagedResponse } from '../models/pagination';

describe('CouriersApi', () => {
  let service: CouriersApi;
  let httpMock: HttpTestingController;

  const mockCourier: Courier = {
    id: 'cour-001',
    name: 'Sokha Chan',
    phone: '+855 12 345 678',
    vehicleType: 'SCOOTER',
    plateNumber: '1AB-2345',
    activeShift: true,
    batteryPercent: 88,
    currentLatitude: 11.5585,
    currentLongitude: 104.9255,
  };

  const mockPaged: PagedResponse<Courier> = {
    content: [mockCourier],
    totalElements: 1,
    totalPages: 1,
    size: 10,
    number: 0,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CouriersApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(CouriersApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() sends query params and returns paged couriers', async () => {
    const promise = service.list({ shift: 'ON', vehicleType: 'SCOOTER', page: 0, size: 10, search: 'Sokha' });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/couriers` &&
        r.params.get('shift') === 'ON' &&
        r.params.get('vehicleType') === 'SCOOTER' &&
        r.params.get('search') === 'Sokha' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '10'
    );
    expect(req.request.method).toBe('GET');
    req.flush(mockPaged);

    const res = await promise;
    expect(res).toEqual(mockPaged);
  });

  it('toggleShift() sends PATCH request to /admin/couriers/:id/shift', async () => {
    const promise = service.toggleShift('cour-001', false);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/couriers/cour-001/shift`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ activeShift: false });
    req.flush({ ...mockCourier, activeShift: false });

    const res = await promise;
    expect(res.activeShift).toBe(false);
  });

  it('create() sends POST request with courier payload', async () => {
    const payload = {
      name: 'Vannak Ouk',
      phone: '+855 12 777 888',
      vehicleType: 'VAN' as const,
      plateNumber: '2B-1234',
    };
    const promise = service.create(payload);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/couriers`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ id: 'cour-999', ...payload, activeShift: true, batteryPercent: 100, currentLatitude: 11.5, currentLongitude: 104.9 });

    const res = await promise;
    expect(res.id).toBe('cour-999');
    expect(res.name).toBe('Vannak Ouk');
  });
});
