import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../environments/environment';
import { getBannerScheduleState } from '../models/banner';
import { BannersApi } from './banners.api';

describe('BannersApi', () => {
  let service: BannersApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [BannersApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(BannersApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() unwraps SuccessResponse and normalizes Lombok active vs isActive boolean fields', async () => {
    const promise = service.list();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/banners`);
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Banners retrieved successfully',
      timestamp: '2026-11-08T10:00:00Z',
      payload: [
        {
          id: 'ban-1',
          title: 'Autumn Linen',
          subtitle: null,
          imageUrl: 'https://cdn.example.com/1.jpg',
          linkType: 'COLLECTION',
          linkTarget: 'autumn',
          displayOrder: 0,
          active: true,
          startsAt: null,
          expiresAt: null,
        },
        {
          id: 'ban-2',
          title: 'Winter Draft',
          imageUrl: 'https://cdn.example.com/2.jpg',
          displayOrder: 1,
          isActive: false,
        },
      ],
    });

    const res = await promise;
    expect(res.length).toBe(2);
    expect(res[0].isActive).toBe(true);
    expect(res[1].isActive).toBe(false);
    expect(res[1].subtitle).toBeNull();
  });

  it('create() posts BannerRequest and unwraps created banner', async () => {
    const payload = {
      title: 'Spring Drop',
      subtitle: 'Fresh silhouettes',
      imageUrl: 'https://cdn.example.com/spring.jpg',
      linkType: 'CATEGORY',
      linkTarget: 'tops',
      displayOrder: 2,
      isActive: true,
      startsAt: null,
      expiresAt: null,
    };

    const promise = service.create(payload);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/banners`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);

    req.flush({
      statusCode: 201,
      message: 'Banner created successfully',
      timestamp: '2026-11-08T10:05:00Z',
      payload: { id: 'ban-3', ...payload },
    });

    const created = await promise;
    expect(created.id).toBe('ban-3');
    expect(created.title).toBe('Spring Drop');
  });

  it('update() puts BannerRequest to /admin/banners/{id}', async () => {
    const payload = {
      title: 'Updated Drop',
      imageUrl: 'https://cdn.example.com/updated.jpg',
      displayOrder: 0,
      isActive: false,
    };

    const promise = service.update('ban-1', payload);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/banners/ban-1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);

    req.flush({
      statusCode: 200,
      message: 'Banner updated successfully',
      timestamp: '2026-11-08T10:06:00Z',
      payload: { id: 'ban-1', ...payload },
    });

    const updated = await promise;
    expect(updated.title).toBe('Updated Drop');
    expect(updated.isActive).toBe(false);
  });

  it('updateStatus() sends PATCH /admin/banners/{id}/status?isActive=... and handles 204', async () => {
    const promise = service.updateStatus('ban-1', false);

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/banners/ban-1/status` &&
        r.params.get('isActive') === 'false',
    );
    expect(req.request.method).toBe('PATCH');
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });

  it('reorder() sends PATCH /admin/banners/reorder with { orderedIds } and handles 204', async () => {
    const promise = service.reorder(['ban-2', 'ban-1']);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/banners/reorder`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ orderedIds: ['ban-2', 'ban-1'] });
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });

  it('delete() sends DELETE /admin/banners/{id} and handles 204', async () => {
    const promise = service.delete('ban-1');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/banners/ban-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });

  it('computes banner schedule states accurately', () => {
    const now = Date.parse('2026-11-10T12:00:00Z');
    expect(getBannerScheduleState({ isActive: false, startsAt: null, expiresAt: null }, now)).toBe('INACTIVE');
    expect(
      getBannerScheduleState(
        { isActive: true, startsAt: '2026-11-15T00:00:00Z', expiresAt: null },
        now,
      ),
    ).toBe('SCHEDULED');
    expect(
      getBannerScheduleState(
        { isActive: true, startsAt: null, expiresAt: '2026-11-09T00:00:00Z' },
        now,
      ),
    ).toBe('EXPIRED');
    expect(
      getBannerScheduleState(
        { isActive: true, startsAt: '2026-11-01T00:00:00Z', expiresAt: '2026-11-20T00:00:00Z' },
        now,
      ),
    ).toBe('ACTIVE');
  });
});
