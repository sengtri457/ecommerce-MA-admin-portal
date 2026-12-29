import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ProductsPage } from './products.page';
import { CatalogApi } from '../../api/catalog.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ProductDetail, ProductSummary } from '../../models/product';
import { Department } from '../../models/taxonomy';

describe('ProductsPage', () => {
  let fixture: ComponentFixture<ProductsPage>;
  let component: ProductsPage;
  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    adjustVariantStock: ReturnType<typeof vi.fn>;
    updateStatus: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let mockTaxonomyApi: {
    getTree: ReturnType<typeof vi.fn>;
  };
  let mockConfirmDialog: {
    open: ReturnType<typeof vi.fn>;
  };

  const mockTaxonomy: Department[] = [
    {
      id: 'dept-1',
      slug: 'women',
      name: 'Women',
      categories: [
        {
          id: 'cat-101',
          departmentId: 'dept-1',
          slug: 'tops',
          name: 'Tops',
          subcategories: [
            { id: 'sub-1', categoryId: 'cat-101', slug: 'tees', name: 'Tees' },
          ],
        },
      ],
    },
  ];

  // Note: ProductSummary intentionally has NO `variants` or `isActive` fields
  const mockSummary: ProductSummary = {
    id: 101,
    uuidId: '00000000-0000-0000-0000-000000000101',
    title: 'Classic Cotton Oversized Tee',
    brand: 'MA Atelier',
    description: 'Heavyweight organic cotton.',
    material: '100% Cotton',
    care: 'Cold gentle wash',
    basePrice: 18.0,
    originalPrice: 20.0,
    discountPercent: 10,
    rating: 4.8,
    reviewCount: 14,
    isNew: true,
    isFeatured: false,
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-05T14:20:00Z',
    images: [{ id: 'img-1', imageUrl: 'https://example.com/tee.jpg', displayOrder: 0 }],
    subcategory: {
      id: 'sub-1',
      name: 'Tees',
      slug: 'tees',
    },
  };

  const mockDetail: ProductDetail = {
    ...mockSummary,
    variants: [
      {
        id: 'var-101',
        sku: 'TEE-WHT-S',
        colorName: 'Pure White',
        colorHex: '#FFFFFF',
        size: 'S',
        stockQuantity: 10,
      },
    ],
  };

  beforeEach(async () => {
    mockApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockSummary],
        totalElements: 25,
        totalPages: 2,
        size: 20,
        number: 0,
      }),
      getById: vi.fn().mockResolvedValue(mockDetail),
      adjustVariantStock: vi.fn().mockResolvedValue(undefined),
      updateStatus: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    mockTaxonomyApi = {
      getTree: vi.fn().mockResolvedValue(mockTaxonomy),
    };

    mockConfirmDialog = {
      open: vi.fn().mockResolvedValue(true),
    };

    TestBed.configureTestingModule({
      imports: [ProductsPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: CatalogApi, useValue: mockApi },
        { provide: TaxonomyApi, useValue: mockTaxonomyApi },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
      ],
    });

    fixture = TestBed.createComponent(ProductsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();
  });

  it('renders page header, Active/Inactive/All tabs, taxonomy dropdowns, and Add Product link', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Products & Catalog');

    const tabs = el.querySelectorAll('nav button');
    expect(tabs.length).toBe(3); // All, Active, Inactive

    const addBtn = el.querySelector('a[href="/products/new"]');
    expect(addBtn).toBeTruthy();

    expect(el.querySelector('[data-testid="product-row-101"]')?.textContent).toContain(
      'Classic Cotton Oversized Tee',
    );
  });

  it('calls api.list with server pagination params and updates filters cleanly', async () => {
    expect(mockApi.list).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 0,
        size: 20,
        sort: 'createdAt,desc',
      }),
      expect.any(AbortSignal),
    );

    component.onStatusFilterChange('INACTIVE');
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 20));

    expect(mockApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ active: false, page: 0 }),
      expect.any(AbortSignal),
    );

    component.onDepartmentSelected('dept-1');
    component.onCategorySelected('cat-101');
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 20));

    expect(mockApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ departmentId: 'dept-1', categoryId: 'cat-101' }),
      expect.any(AbortSignal),
    );
  });

  it('navigates server pages with nextPage() and prevPage()', async () => {
    expect(component.pageIndex()).toBe(0);
    component.nextPage();
    expect(component.pageIndex()).toBe(1);
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 20));

    expect(mockApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1 }),
      expect.any(AbortSignal),
    );

    component.prevPage();
    expect(component.pageIndex()).toBe(0);
  });

  it('fetches ProductDetail via getById when opening drawer and commits signed stock delta', async () => {
    component.onProductSelected(mockSummary);
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    expect(mockApi.getById).toHaveBeenCalledWith(101, expect.any(AbortSignal));
    const drawerTitle = fixture.nativeElement.querySelector('#stock-drawer-title');
    expect(drawerTitle?.textContent).toContain('Classic Cotton Oversized Tee');

    // Stock 10 -> 20 sends delta +10
    await component.onVariantStockCommit({ variantId: 'var-101', newStock: 20 });
    expect(mockApi.adjustVariantStock).toHaveBeenCalledWith('var-101', 10);

    // Zero delta skips API call
    mockApi.adjustVariantStock.mockClear();
    await component.onVariantStockCommit({ variantId: 'var-101', newStock: 10 });
    expect(mockApi.adjustVariantStock).not.toHaveBeenCalled();

    component.closeDrawer();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#stock-drawer-title')).toBeNull();
  });

  it('toggles visibility status and soft-deletes with confirmation dialog', async () => {
    await component.setProductStatus(101, false);
    expect(mockApi.updateStatus).toHaveBeenCalledWith(101, false);

    await component.confirmDeleteProduct(mockSummary);
    expect(mockConfirmDialog.open).toHaveBeenCalled();
    expect(mockApi.delete).toHaveBeenCalledWith(101);
  });
});
