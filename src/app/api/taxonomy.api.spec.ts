import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TaxonomyApi } from './taxonomy.api';
import { environment } from '../../environments/environment';

describe('TaxonomyApi', () => {
  let api: TaxonomyApi;
  let httpMock: HttpTestingController;

  const wrap = <T>(payload: T, statusCode = 200) => ({
    statusCode,
    message: 'OK',
    timestamp: '2026-12-29T09:00:00.000',
    payload,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TaxonomyApi, provideHttpClient(), provideHttpClientTesting()],
    });

    api = TestBed.inject(TaxonomyApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getTree() composes 3-tier hierarchy from public /catalog endpoints and stitches parent FKs', async () => {
    const treePromise = api.getTree();

    const deptReq = httpMock.expectOne(`${environment.apiBaseUrl}/catalog/departments`);
    expect(deptReq.request.method).toBe('GET');
    deptReq.flush(
      wrap([{ id: 'dept-1', slug: 'women', name: 'Women', iconUrl: null, displayOrder: 1 }]),
    );

    await Promise.resolve();
    await Promise.resolve();

    const catReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/catalog/departments/dept-1/categories`,
    );
    expect(catReq.request.method).toBe('GET');
    catReq.flush(
      wrap([
        { id: 'cat-1', slug: 'clothing', name: 'Clothing', imageUrl: null, iconUrl: null, displayOrder: 1 },
      ]),
    );

    await Promise.resolve();
    await Promise.resolve();

    const subReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/catalog/categories/cat-1/subcategories`,
    );
    expect(subReq.request.method).toBe('GET');
    subReq.flush(
      wrap([{ id: 'sub-1', slug: 'tops', name: 'Tops', iconUrl: null }]),
    );

    const tree = await treePromise;
    expect(tree).toEqual([
      {
        id: 'dept-1',
        slug: 'women',
        name: 'Women',
        iconUrl: null,
        displayOrder: 1,
        categories: [
          {
            id: 'cat-1',
            departmentId: 'dept-1',
            slug: 'clothing',
            name: 'Clothing',
            imageUrl: null,
            iconUrl: null,
            displayOrder: 1,
            subcategories: [
              {
                id: 'sub-1',
                categoryId: 'cat-1',
                slug: 'tops',
                name: 'Tops',
                iconUrl: null,
              },
            ],
          },
        ],
      },
    ]);
  });

  it('creates, updates, reorders, and deletes departments via /api/v1/admin/departments', async () => {
    const createP = api.createDepartment({ name: 'Men', slug: 'men' });
    const createReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/departments`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ name: 'Men', slug: 'men' });
    createReq.flush(wrap({ id: 'dept-2', slug: 'men', name: 'Men', displayOrder: 2 }, 201));
    expect((await createP).id).toBe('dept-2');

    const updateP = api.updateDepartment('dept-2', { name: 'Menswear' });
    const updateReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/departments/dept-2`);
    expect(updateReq.request.method).toBe('PUT');
    updateReq.flush(wrap({ id: 'dept-2', slug: 'men', name: 'Menswear', displayOrder: 2 }));
    expect((await updateP).name).toBe('Menswear');

    const reorderP = api.reorderDepartments(['dept-2', 'dept-1']);
    const reorderReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/departments/reorder`);
    expect(reorderReq.request.method).toBe('PATCH');
    expect(reorderReq.request.body).toEqual({ orderedIds: ['dept-2', 'dept-1'] });
    reorderReq.flush(null, { status: 204, statusText: 'No Content' });
    await reorderP;

    const deleteP = api.deleteDepartment('dept-2');
    const deleteReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/departments/dept-2`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null, { status: 204, statusText: 'No Content' });
    await deleteP;
  });

  it('creates, updates, reorders, and deletes categories with verified departmentId payload', async () => {
    const createP = api.createCategory({ departmentId: 'dept-1', name: 'Accessories' });
    const createReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/categories`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ departmentId: 'dept-1', name: 'Accessories' });
    createReq.flush(wrap({ id: 'cat-999', slug: 'accessories', name: 'Accessories' }, 201));
    const created = await createP;
    expect(created.departmentId).toBe('dept-1');
    expect(created.id).toBe('cat-999');

    const reorderP = api.reorderCategories('dept-1', ['cat-999']);
    const reorderReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/categories/reorder/dept-1`,
    );
    expect(reorderReq.request.method).toBe('PATCH');
    reorderReq.flush(null, { status: 204, statusText: 'No Content' });
    await reorderP;

    const deleteP = api.deleteCategory('cat-999');
    const deleteReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/categories/cat-999`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(
      {
        statusCode: 409,
        error: 'CONFLICT',
        message: 'Cannot delete a category that still contains subcategories.',
        path: '/api/v1/admin/categories/cat-999',
      },
      { status: 409, statusText: 'Conflict' },
    );

    await expect(deleteP).rejects.toMatchObject({ status: 409 });
  });

  it('creates, updates, and deletes subcategories with verified categoryId payload', async () => {
    const createP = api.createSubcategory({ categoryId: 'cat-101', name: 'Bags' });
    const createReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/subcategories`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ categoryId: 'cat-101', name: 'Bags' });
    createReq.flush(wrap({ id: 'sub-999', slug: 'bags', name: 'Bags' }, 201));
    const created = await createP;
    expect(created.categoryId).toBe('cat-101');

    const updateP = api.updateSubcategory('sub-999', { categoryId: 'cat-101', name: 'Handbags' });
    const updateReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/subcategories/sub-999`);
    expect(updateReq.request.method).toBe('PUT');
    updateReq.flush(wrap({ id: 'sub-999', slug: 'bags', name: 'Handbags' }));
    expect((await updateP).name).toBe('Handbags');

    const deleteP = api.deleteSubcategory('sub-999');
    const deleteReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/subcategories/sub-999`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null, { status: 204, statusText: 'No Content' });
    await deleteP;
  });
});
