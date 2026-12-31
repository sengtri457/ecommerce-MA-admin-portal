import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../environments/environment';
import { AdminStoreSettings } from '../models/settings';
import { SettingsApi } from './settings.api';

describe('SettingsApi', () => {
  let service: SettingsApi;
  let httpMock: HttpTestingController;

  const mockSettings: AdminStoreSettings = {
    id: 'settings-uuid-1',
    storeName: 'MA Atelier Phnom Penh',
    supportEmail: 'support@ma-atelier.com',
    supportPhone: '+855 23 888 999',
    currency: 'USD',
    exchangeRateKhr: 4100,
    vatNumber: 'K001-901234567',
    autoAssignCouriers: false,
    bakongKhqrEnabled: true,
    cashOnDeliveryEnabled: true,
    defaultPaymentMethod: 'BAKONG_KHQR',
    updatedAt: '2026-11-05T10:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [SettingsApi, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SettingsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getSettings() calls GET /admin/settings and unwraps SuccessResponse', async () => {
    const promise = service.getSettings();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings`);
    expect(req.request.method).toBe('GET');
    req.flush({
      statusCode: 200,
      message: 'OK',
      timestamp: '2026-11-05T10:00:00Z',
      payload: mockSettings,
    });

    const res = await promise;
    expect(res.storeName).toBe('MA Atelier Phnom Penh');
    expect(res.exchangeRateKhr).toBe(4100);
  });

  it('updateSettings() calls PUT /admin/settings and unwraps SuccessResponse', async () => {
    const payload = {
      storeName: 'MA Boutique',
      supportEmail: 'ops@ma-atelier.com',
      supportPhone: '+855 23 777 888',
      currency: 'USD' as const,
      exchangeRateKhr: 4050,
      vatNumber: null,
      autoAssignCouriers: true,
    };

    const promise = service.updateSettings(payload);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush({
      statusCode: 200,
      message: 'Updated',
      timestamp: '2026-11-05T10:00:00Z',
      payload: { ...mockSettings, ...payload },
    });

    const res = await promise;
    expect(res.storeName).toBe('MA Boutique');
    expect(res.autoAssignCouriers).toBe(true);
  });

  it('updatePaymentMethods() calls PATCH /admin/settings/payment-methods and unwraps SuccessResponse', async () => {
    const payload = {
      bakongKhqrEnabled: false,
      cashOnDeliveryEnabled: true,
      defaultPaymentMethod: 'CASH_ON_DELIVERY' as const,
    };

    const promise = service.updatePaymentMethods(payload);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/payment-methods`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(payload);
    req.flush({
      statusCode: 200,
      message: 'Payment methods updated',
      timestamp: '2026-11-05T10:00:00Z',
      payload: { ...mockSettings, ...payload },
    });

    const res = await promise;
    expect(res.defaultPaymentMethod).toBe('CASH_ON_DELIVERY');
    expect(res.bakongKhqrEnabled).toBe(false);
  });
});
