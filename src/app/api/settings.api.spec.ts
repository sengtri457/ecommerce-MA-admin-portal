import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SettingsApi } from './settings.api';
import { environment } from '../../environments/environment';
import { ApiKey, StoreProfile, WebhookConfig } from '../models/settings';

describe('SettingsApi', () => {
  let service: SettingsApi;
  let httpMock: HttpTestingController;

  const mockProfile: StoreProfile = {
    storeName: 'MA E-Commerce Flagship',
    contactEmail: 'operations@ma-store.com.kh',
    supportPhone: '+855 23 999 888',
    currency: 'USD',
    timezone: 'Asia/Phnom_Penh (GMT+7)',
    address: '#88 Preah Norodom Blvd, Daun Penh, Phnom Penh, Cambodia',
    deliveryRadiusKm: 25,
  };

  const mockKeys: ApiKey[] = [
    {
      id: 'key-001',
      name: 'Production Mobile Client',
      prefix: 'ma_live_',
      secretMasked: 'ma_live_••••••••••••9a7b',
      createdAt: '2026-08-01T04:00:00Z',
    },
  ];

  const mockWebhooks: WebhookConfig[] = [
    {
      id: 'wh-001',
      url: 'https://api.logistics-partner.com.kh/hooks/orders',
      events: ['order.dispatched'],
      active: true,
      createdAt: '2026-08-10T10:00:00Z',
    },
  ];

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

  it('getProfile() and updateProfile()', async () => {
    const getPromise = service.getProfile();
    const getReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/profile`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush(mockProfile);
    expect(await getPromise).toEqual(mockProfile);

    const updatePromise = service.updateProfile({ storeName: 'MA Flagship Updated' });
    const putReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/profile`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({ storeName: 'MA Flagship Updated' });
    putReq.flush({ ...mockProfile, storeName: 'MA Flagship Updated' });
    const updated = await updatePromise;
    expect(updated.storeName).toBe('MA Flagship Updated');
  });

  it('listApiKeys(), createApiKey(), revealApiKey(), and revokeApiKey()', async () => {
    const listPromise = service.listApiKeys();
    const listReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/api-keys`);
    listReq.flush(mockKeys);
    expect(await listPromise).toEqual(mockKeys);

    const createPromise = service.createApiKey('New Test Key');
    const createReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/api-keys`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush(mockKeys[0]);
    expect(await createPromise).toEqual(mockKeys[0]);

    const revealPromise = service.revealApiKey('key-001');
    const revealReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/api-keys/key-001/reveal`);
    expect(revealReq.request.method).toBe('POST');
    revealReq.flush({ id: 'key-001', secret: 'ma_live_sk_secret_123' });
    expect(await revealPromise).toEqual({ id: 'key-001', secret: 'ma_live_sk_secret_123' });

    const revokePromise = service.revokeApiKey('key-001');
    const revokeReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/api-keys/key-001`);
    expect(revokeReq.request.method).toBe('DELETE');
    revokeReq.flush(null);
    await revokePromise;
  });

  it('listWebhooks(), createWebhook(), toggleWebhookActive(), and deleteWebhook()', async () => {
    const listPromise = service.listWebhooks();
    const listReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/webhooks`);
    listReq.flush(mockWebhooks);
    expect(await listPromise).toEqual(mockWebhooks);

    const createPromise = service.createWebhook({ url: 'https://test.com', events: ['order.created'] });
    const createReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/webhooks`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush(mockWebhooks[0]);
    expect(await createPromise).toEqual(mockWebhooks[0]);

    const togglePromise = service.toggleWebhookActive('wh-001', false);
    const toggleReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/webhooks/wh-001/active`);
    expect(toggleReq.request.method).toBe('PATCH');
    toggleReq.flush({ ...mockWebhooks[0], active: false });
    expect(await togglePromise).toEqual({ ...mockWebhooks[0], active: false });

    const deletePromise = service.deleteWebhook('wh-001');
    const deleteReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/webhooks/wh-001`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);
    await deletePromise;
  });
});
