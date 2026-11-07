import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CatalogApi } from './catalog.api';
import { environment } from '../../environments/environment';
import { Product, ProductVariant } from '../models/product';

describe('CatalogApi', () => {
  let service: CatalogApi;
  let httpMock: HttpTestingController;

  const mockVariant: ProductVariant = {
    id: 'var-101',
    productId: 'prod-001',
    colorName: 'Pure White',
    colorHex: '#FFFFFF',
    size: 'M',
    sku: 'TEE-WHT-M',
    stockQuantity: 10,
  };

  const mockProduct: Product = {
    id: 'prod-001',
    title: 'Classic Cotton Oversized Tee',
    description: 'Heavyweight organic cotton.',
    basePrice: 18.0,
    category: 'Tops',
    images: ['https://example.com/tee.jpg'],
    variants: [mockVariant],
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-05T14:20:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CatalogApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(CatalogApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() should request products with query parameters', async () => {
    const promise = service.list({ page: 0, size: 10, category: 'Tops', search: 'cotton' });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/products` &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '10' &&
        r.params.get('category') === 'Tops' &&
        r.params.get('search') === 'cotton'
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      content: [mockProduct],
      totalElements: 1,
      totalPages: 1,
      size: 10,
      number: 0,
    });

    const res = await promise;
    expect(res.content.length).toBe(1);
    expect(res.content[0].title).toBe('Classic Cotton Oversized Tee');
  });

  it('getById() should fetch a single product', async () => {
    const promise = service.getById('prod-001');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/prod-001`);
    expect(req.request.method).toBe('GET');
    req.flush(mockProduct);

    const res = await promise;
    expect(res.id).toBe('prod-001');
  });

  it('create() should post new product payload', async () => {
    const newProd = {
      title: 'New Shirt',
      description: 'Linen shirt',
      basePrice: 25.0,
      category: 'Tops',
      images: [],
      variants: [],
    };
    const promise = service.create(newProd);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(newProd);

    req.flush({ ...newProd, id: 'prod-999', createdAt: '', updatedAt: '' });

    const res = await promise;
    expect(res.id).toBe('prod-999');
  });

  it('update() should put updated product payload', async () => {
    const promise = service.update('prod-001', { basePrice: 20.0 });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/prod-001`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ basePrice: 20.0 });

    req.flush({ ...mockProduct, basePrice: 20.0 });

    const res = await promise;
    expect(res.basePrice).toBe(20.0);
  });

  it('updateVariantStock() should patch variant stock endpoint', async () => {
    const promise = service.updateVariantStock('var-101', 15);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/variants/var-101/stock`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ stockQuantity: 15 });

    req.flush({ ...mockVariant, stockQuantity: 15 });

    const res = await promise;
    expect(res.stockQuantity).toBe(15);
  });
});
