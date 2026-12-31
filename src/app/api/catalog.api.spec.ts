import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CatalogApi } from './catalog.api';
import { environment } from '../../environments/environment';
import {
  ProductDetail,
  ProductImage,
  ProductRequest,
  ProductSummary,
  ProductVariant,
} from '../models/product';

describe('CatalogApi', () => {
  let service: CatalogApi;
  let httpMock: HttpTestingController;

  const mockVariant: ProductVariant = {
    id: 'var-101',
    sku: 'TEE-WHT-M',
    colorName: 'Pure White',
    colorHex: '#FFFFFF',
    size: 'M',
    stockQuantity: 10,
    priceOverride: null,
  };

  const mockSummary: ProductSummary = {
    id: 101,
    uuidId: '00000000-0000-0000-0000-000000000101',
    title: 'Classic Cotton Oversized Tee',
    brand: 'MA Atelier',
    description: 'Heavyweight organic cotton.',
    material: '100% Cotton',
    care: 'Cold wash',
    basePrice: 18.0,
    originalPrice: 20.0,
    discountPercent: 10,
    rating: 4.8,
    reviewCount: 15,
    isNew: true,
    isFeatured: false,
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-05T14:20:00Z',
    images: [{ id: 'img-1', imageUrl: 'https://example.com/tee.jpg', displayOrder: 0 }],
    subcategory: {
      id: 'sub-1',
      name: 'Tops & Tees',
      slug: 'tops-tees',
    },
  };

  const mockDetail: ProductDetail = {
    ...mockSummary,
    variants: [mockVariant],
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

  it('list() sends verified backend filter params and normalizes 1-based PaginationResponse to 0-based PagedResponse', async () => {
    const promise = service.list({
      page: 0,
      size: 20,
      sort: 'createdAt,desc',
      searchTerm: 'cotton',
      departmentId: 'dept-1',
      categoryId: 'cat-1',
      active: true,
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/products` &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '20' &&
        r.params.get('sort') === 'createdAt,desc' &&
        r.params.get('searchTerm') === 'cotton' &&
        r.params.get('departmentId') === 'dept-1' &&
        r.params.get('categoryId') === 'cat-1' &&
        r.params.get('active') === 'true',
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Products retrieved',
      timestamp: '2026-11-05T14:20:00Z',
      page: 1,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
      empty: false,
      hasNext: false,
      hasPrevious: false,
      payload: [mockSummary],
    });

    const res = await promise;
    expect(res.content).toEqual([mockSummary]);
    expect(res.number).toBe(0);
    expect(res.totalElements).toBe(1);
    expect(res.totalPages).toBe(1);
  });

  it('getById() unwraps SuccessResponse<ProductDetail> with variants', async () => {
    const promise = service.getById(101);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/101`);
    expect(req.request.method).toBe('GET');
    req.flush({
      statusCode: 200,
      message: 'OK',
      timestamp: '2026-11-05T14:20:00Z',
      payload: mockDetail,
    });

    const res = await promise;
    expect(res.id).toBe(101);
    expect(res.variants.length).toBe(1);
  });

  it('create() submits multipart/form-data with JSON product string and binary images parts', async () => {
    const payload: ProductRequest = {
      subcategoryId: 'sub-1',
      title: 'Minimalist Linen Shirt',
      brand: 'MA Atelier',
      originalPrice: 40,
      discountPercent: 10,
      isNew: true,
      isFeatured: false,
      variants: [
        {
          sku: 'SHIRT-BLK-M',
          colorName: 'Jet Black',
          colorHex: '#121212',
          size: 'M',
          stockQuantity: 12,
        },
      ],
    };
    const file = new File([new Uint8Array([1, 2, 3])], 'shirt.jpg', { type: 'image/jpeg' });

    const promise = service.create(payload, [file]);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);

    const formData = req.request.body as FormData;
    expect(formData.get('product')).toBe(JSON.stringify(payload));
    const uploadedFiles = formData.getAll('images');
    expect(uploadedFiles.length).toBe(1);
    expect((uploadedFiles[0] as File).name).toBe('shirt.jpg');

    req.flush({
      statusCode: 201,
      message: 'Product created',
      timestamp: '2026-11-05T14:20:00Z',
      payload: mockDetail,
    });

    const res = await promise;
    expect(res.id).toBe(101);
  });

  it('update() sends PUT JSON and unwraps ProductSummary', async () => {
    const updateReq: ProductRequest = {
      subcategoryId: 'sub-1',
      title: 'Updated Tee',
      brand: 'MA Atelier',
      originalPrice: 25,
      discountPercent: 0,
    };

    const promise = service.update(101, updateReq);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/101`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(updateReq);

    req.flush({
      statusCode: 200,
      message: 'Updated',
      timestamp: '2026-11-05T14:20:00Z',
      payload: { ...mockSummary, title: 'Updated Tee', basePrice: 25 },
    });

    const res = await promise;
    expect(res.title).toBe('Updated Tee');
  });

  it('updateStatus() sends PATCH /status?isActive= and handles 204 No Content', async () => {
    const promise = service.updateStatus(101, false);

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/products/101/status` &&
        r.params.get('isActive') === 'false',
    );
    expect(req.request.method).toBe('PATCH');
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });

  it('delete() sends DELETE /admin/products/{id} and handles 204 No Content', async () => {
    const promise = service.delete(101);

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/101`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });

  it('addImages(), removeImage(), and reorderImages() target verified image endpoints', async () => {
    const file = new File([new Uint8Array([1, 2])], 'photo.webp', { type: 'image/webp' });
    const addedImages: ProductImage[] = [
      { id: 'img-2', imageUrl: 'https://example.com/2.webp', displayOrder: 1 },
    ];

    const addPromise = service.addImages(101, [file]);
    const addReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/101/images`);
    expect(addReq.request.method).toBe('POST');
    expect(addReq.request.body instanceof FormData).toBe(true);
    expect((addReq.request.body as FormData).getAll('images').length).toBe(1);
    addReq.flush({
      statusCode: 201,
      message: 'Added',
      timestamp: '2026-11-05T14:20:00Z',
      payload: addedImages,
    });
    expect(await addPromise).toEqual(addedImages);

    const removePromise = service.removeImage('img-2');
    const removeReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/images/img-2`);
    expect(removeReq.request.method).toBe('DELETE');
    removeReq.flush(null, { status: 204, statusText: 'No Content' });
    await expect(removePromise).resolves.toBeUndefined();

    const reorderPromise = service.reorderImages(101, ['img-2', 'img-1']);
    const reorderReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/products/101/images/reorder`,
    );
    expect(reorderReq.request.method).toBe('PATCH');
    expect(reorderReq.request.body).toEqual({ orderedIds: ['img-2', 'img-1'] });
    reorderReq.flush(null, { status: 204, statusText: 'No Content' });
    await expect(reorderPromise).resolves.toBeUndefined();
  });

  it('addVariant(), updateVariant(), adjustVariantStock() (signed delta -> 204), and removeVariant() target verified variant endpoints', async () => {
    const addPromise = service.addVariant(101, {
      sku: 'TEE-BLK-L',
      colorName: 'Jet Black',
      colorHex: '#121212',
      size: 'L',
      stockQuantity: 8,
    });
    const addReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/101/variants`);
    expect(addReq.request.method).toBe('POST');
    addReq.flush({
      statusCode: 201,
      message: 'Created',
      timestamp: '2026-11-05T14:20:00Z',
      payload: { ...mockVariant, id: 'var-102', sku: 'TEE-BLK-L' },
    });
    expect((await addPromise).id).toBe('var-102');

    const updPromise = service.updateVariant('var-101', {
      sku: 'TEE-WHT-M2',
      colorName: 'Off White',
      colorHex: '#FAFAFA',
      size: 'M',
      priceOverride: 21.5,
    });
    const updReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/variants/var-101`);
    expect(updReq.request.method).toBe('PUT');
    updReq.flush({
      statusCode: 200,
      message: 'Updated',
      timestamp: '2026-11-05T14:20:00Z',
      payload: { ...mockVariant, sku: 'TEE-WHT-M2', priceOverride: 21.5 },
    });
    expect((await updPromise).sku).toBe('TEE-WHT-M2');

    const deltaPromise = service.adjustVariantStock('var-101', -4);
    const deltaReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/products/variants/var-101/stock`,
    );
    expect(deltaReq.request.method).toBe('PATCH');
    expect(deltaReq.request.body).toEqual({ quantity: -4 });
    deltaReq.flush(null, { status: 204, statusText: 'No Content' });
    await expect(deltaPromise).resolves.toBeUndefined();

    const delPromise = service.removeVariant('var-101');
    const delReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/variants/var-101`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null, { status: 204, statusText: 'No Content' });
    await expect(delPromise).resolves.toBeUndefined();
  });

  it('rejects immediately when passed an already-aborted AbortSignal', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(service.list({}, controller.signal)).rejects.toThrow('Request aborted');
  });

  it('listDeleted(), restoreProduct(), permanentDeleteProduct(), and clearDeletedProducts() target verified product trash endpoints', async () => {
    const deletedRow = {
      id: 901,
      uuidId: '00000000-0000-0000-0000-000000000901',
      title: 'Archived Silk Shirt',
      brand: 'MA Atelier',
      basePrice: 64,
      originalPrice: 80,
      discountPercent: 20,
      thumbnailUrl: null,
      departmentName: 'Men',
      categoryName: 'Tops',
      subcategoryName: 'Shirts',
      isActive: false,
      deletedAt: '2026-11-05T11:30:00Z',
    };

    const listPromise = service.listDeleted({ searchTerm: 'Silk', page: 0, size: 20, sort: 'deletedAt,desc' });
    const listReq = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/products/deleted` &&
        r.params.get('searchTerm') === 'Silk' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '20',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({
      statusCode: 200,
      message: 'Deleted products retrieved successfully',
      timestamp: '2026-11-05T12:00:00Z',
      page: 1,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
      empty: false,
      hasNext: false,
      hasPrevious: false,
      payload: [deletedRow],
    });
    const listRes = await listPromise;
    expect(listRes.content).toEqual([deletedRow]);
    expect(listRes.number).toBe(0);

    const restorePromise = service.restoreProduct(901);
    const restoreReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/901/restore`);
    expect(restoreReq.request.method).toBe('PATCH');
    restoreReq.flush(null, { status: 204, statusText: 'No Content' });
    await expect(restorePromise).resolves.toBeUndefined();

    const permPromise = service.permanentDeleteProduct(901);
    const permReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/901/permanent`);
    expect(permReq.request.method).toBe('DELETE');
    permReq.flush(null, { status: 204, statusText: 'No Content' });
    await expect(permPromise).resolves.toBeUndefined();

    const clearPromise = service.clearDeletedProducts();
    const clearReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products/deleted`);
    expect(clearReq.request.method).toBe('DELETE');
    clearReq.flush({
      statusCode: 200,
      message: 'Deleted products cleared successfully',
      timestamp: '2026-11-05T12:05:00Z',
      payload: { deletedCount: 3 },
    });
    expect(await clearPromise).toEqual({ deletedCount: 3 });
  });

  it('listDeletedVariants(), restoreVariant(), permanentDeleteVariant(), and clearDeletedVariants() target verified variant trash endpoints', async () => {
    const listPromise = service.listDeletedVariants({ searchTerm: 'TEE', page: 0, size: 20 });
    const listReq = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/products/variants/deleted` &&
        r.params.get('searchTerm') === 'TEE',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({
      statusCode: 200,
      message: 'Deleted variants retrieved successfully',
      timestamp: '2026-11-05T12:00:00Z',
      page: 1,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
      empty: false,
      hasNext: false,
      hasPrevious: false,
      payload: [mockVariant],
    });
    expect((await listPromise).content).toEqual([mockVariant]);

    const restorePromise = service.restoreVariant('var-101');
    const restoreReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/products/variants/var-101/restore`,
    );
    expect(restoreReq.request.method).toBe('PATCH');
    restoreReq.flush(null, { status: 204, statusText: 'No Content' });
    await expect(restorePromise).resolves.toBeUndefined();

    const permPromise = service.permanentDeleteVariant('var-101');
    const permReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/products/variants/var-101/permanent`,
    );
    expect(permReq.request.method).toBe('DELETE');
    permReq.flush(null, { status: 204, statusText: 'No Content' });
    await expect(permPromise).resolves.toBeUndefined();

    const clearPromise = service.clearDeletedVariants();
    const clearReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/products/variants/deleted`,
    );
    expect(clearReq.request.method).toBe('DELETE');
    clearReq.flush({
      statusCode: 200,
      message: 'Deleted variants cleared successfully',
      timestamp: '2026-11-05T12:05:00Z',
      payload: { deletedCount: 2 },
    });
    expect(await clearPromise).toEqual({ deletedCount: 2 });
  });
});
