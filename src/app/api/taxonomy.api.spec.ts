import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TaxonomyApi } from './taxonomy.api';
import { environment } from '../../environments/environment';

describe('TaxonomyApi', () => {
  let api: TaxonomyApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        TaxonomyApi,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    api = TestBed.inject(TaxonomyApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls GET /admin/taxonomy/tree', async () => {
    const promise = api.getTree();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/taxonomy/tree`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
    await promise;
  });

  it('calls POST /admin/taxonomy/categories', async () => {
    const promise = api.createCategory('dept-1', 'Accessories');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/taxonomy/categories`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ deptId: 'dept-1', name: 'Accessories' });
    req.flush({ id: 'cat-999', name: 'Accessories' });
    await promise;
  });

  it('calls POST /admin/taxonomy/subcategories', async () => {
    const promise = api.createSubcategory('cat-101', 'Bags');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/taxonomy/subcategories`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ catId: 'cat-101', name: 'Bags' });
    req.flush({ id: 'sub-999', name: 'Bags' });
    await promise;
  });
});
