import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AnalyticsApi } from '../../api/analytics.api';
import { CatalogApi } from '../../api/catalog.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { AdminCommerceSummary } from '../../models/analytics';
import { ProductDetail, ProductSummary } from '../../models/product';
import { Department } from '../../models/taxonomy';
import { ToastService } from '../../shared/toast/toast.service';
import { INVENTORY_DETAIL_CONCURRENCY, InventoryPage } from './inventory.page';

function makeSummary(id: number, title: string, brand = 'MA Atelier'): ProductSummary {
  return {
    id,
    uuidId: `00000000-0000-0000-0000-00000000000${id}`,
    title,
    brand,
    description: `${title} description`,
    material: '100% Cotton',
    care: 'Cold wash',
    basePrice: 45,
    originalPrice: 50,
    discountPercent: 10,
    rating: 4.8,
    reviewCount: 6,
    isNew: false,
    isFeatured: false,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-02T00:00:00Z',
    images: [],
    subcategory: {
      id: 'sub-1',
      name: 'Shirts',
      slug: 'shirts',
    },
  };
}

function makeDetail(
  id: number,
  title: string,
  variants: ProductDetail['variants'],
): ProductDetail {
  return {
    ...makeSummary(id, title),
    variants,
  };
}

describe('InventoryPage', () => {
  let fixture: ComponentFixture<InventoryPage>;
  let component: InventoryPage;
  let queryClient: QueryClient;

  let mockCatalogApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    adjustVariantStock: ReturnType<typeof vi.fn>;
  };
  let mockAnalyticsApi: {
    getSummary: ReturnType<typeof vi.fn>;
  };
  let mockTaxonomyApi: {
    getTree: ReturnType<typeof vi.fn>;
  };
  let mockToast: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };

  const mockTaxonomy: Department[] = [
    {
      id: 'dept-1',
      name: 'Menswear',
      slug: 'menswear',
      categories: [
        {
          id: 'cat-1',
          departmentId: 'dept-1',
          name: 'Tops',
          slug: 'tops',
          subcategories: [{ id: 'sub-1', categoryId: 'cat-1', name: 'Shirts', slug: 'shirts' }],
        },
      ],
    },
  ];

  const mockCommerceSummary: AdminCommerceSummary = {
    totalOrders: 120,
    paymentPendingOrders: 4,
    paidOrders: 100,
    cancelledOrders: 10,
    refundedOrders: 6,
    grossPaidRevenue: 8420,
    completedRefundAmount: 180,
    pendingRefundRequests: 2,
    approvedRefundRequests: 1,
    lowStockVariantCount: 19,
    lowStockThreshold: 5,
    totalUsers: 55,
  };

  const product1Detail = makeDetail(101, 'Linen Summer Shirt', [
    {
      id: 'var-1',
      sku: 'SHIRT-LIN-WHT-M',
      colorName: 'White',
      colorHex: '#FFFFFF',
      size: 'M',
      stockQuantity: 12,
    },
    {
      id: 'var-2',
      sku: 'SHIRT-LIN-OLV-L',
      colorName: 'Olive',
      colorHex: '#556B2F',
      size: 'L',
      stockQuantity: 3,
    },
  ]);

  const product2Detail = makeDetail(102, 'Heavyweight Canvas Jacket', [
    {
      id: 'var-3',
      sku: 'JKT-CNV-BLK-M',
      colorName: 'Black',
      colorHex: '#111111',
      size: 'M',
      stockQuantity: 0,
    },
  ]);

  async function flushQueries(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(queryClient.isFetching()).toBe(0);
      },
      { timeout: 4000 },
    );
    // Query results reach the signals one tick after the fetch ends.
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();
  }

  function createComponent(): void {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    TestBed.configureTestingModule({
      imports: [InventoryPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(queryClient),
        { provide: CatalogApi, useValue: mockCatalogApi },
        { provide: AnalyticsApi, useValue: mockAnalyticsApi },
        { provide: TaxonomyApi, useValue: mockTaxonomyApi },
        { provide: ToastService, useValue: mockToast },
      ],
    });

    fixture = TestBed.createComponent(InventoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.resetTestingModule();

    mockCatalogApi = {
      list: vi.fn().mockResolvedValue({
        content: [makeSummary(101, 'Linen Summer Shirt'), makeSummary(102, 'Heavyweight Canvas Jacket')],
        totalElements: 2,
        totalPages: 1,
        size: 10,
        number: 0,
      }),
      getById: vi.fn().mockImplementation(async (id: number) => {
        if (id === 101) return product1Detail;
        if (id === 102) return product2Detail;
        throw new Error(`Unexpected product id ${id}`);
      }),
      adjustVariantStock: vi.fn().mockResolvedValue(undefined),
    };

    mockAnalyticsApi = {
      getSummary: vi.fn().mockResolvedValue(mockCommerceSummary),
    };

    mockTaxonomyApi = {
      getTree: vi.fn().mockResolvedValue(mockTaxonomy),
    };

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn(),
    };
  });

  it('hydrates paginated active products and distinguishes page-scoped metrics from global low-stock alerts', async () => {
    createComponent();
    await flushQueries();

    expect(mockAnalyticsApi.getSummary).toHaveBeenCalledWith(5);
    expect(mockCatalogApi.list).toHaveBeenCalledWith(
      expect.objectContaining({
        active: true,
        page: 0,
        size: 10,
        sort: 'createdAt,desc',
      }),
      expect.any(AbortSignal),
    );
    expect(mockCatalogApi.getById).toHaveBeenCalledWith(101, expect.any(AbortSignal));
    expect(mockCatalogApi.getById).toHaveBeenCalledWith(102, expect.any(AbortSignal));

    const el = fixture.nativeElement as HTMLElement;
    const skusCard = el.querySelector('[data-testid="metric-page-skus"]')!;
    const unitsCard = el.querySelector('[data-testid="metric-page-units"]')!;
    const globalLowCard = el.querySelector('[data-testid="metric-global-low-stock"]')!;
    const outCard = el.querySelector('[data-testid="metric-page-out-of-stock"]')!;

    expect(skusCard.textContent).toContain('SKUs on This Page');
    expect(skusCard.textContent).toContain('3');

    expect(unitsCard.textContent).toContain('Units on This Page');
    expect(unitsCard.textContent).toContain('15'); // 12 + 3 + 0

    expect(globalLowCard.textContent).toContain('Global Low Stock Alerts');
    expect(globalLowCard.textContent).toContain('19'); // Global backend count, not page-scoped 2

    expect(outCard.textContent).toContain('Out of Stock on This Page');
    expect(outCard.textContent).toContain('1');
  });

  it('never falls back to mock products when backend returns an empty list', async () => {
    mockCatalogApi.list.mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 10,
      number: 0,
    });

    createComponent();
    await flushQueries();

    expect(component.stockRows()).toEqual([]);
    expect(component.skusOnPage()).toBe(0);
    expect(mockCatalogApi.getById).not.toHaveBeenCalled();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="inventory-empty"]')).toBeTruthy();
  });

  it('filters hydrated variants on the current page by stock status (ALL, LOW, OUT)', async () => {
    createComponent();
    await flushQueries();

    expect(component.filteredStockRows().length).toBe(3);

    component.stockFilter.set('LOW');
    fixture.detectChanges();
    expect(component.filteredStockRows().map((r) => r.variant.id)).toEqual(['var-2', 'var-3']);

    component.stockFilter.set('OUT');
    fixture.detectChanges();
    expect(component.filteredStockRows().map((r) => r.variant.id)).toEqual(['var-3']);
  });

  it('passes signed deltas (-1, +5, +20) to adjustVariantStock and invalidates affected queries', async () => {
    createComponent();
    await flushQueries();

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const row = component.stockRows()[0]; // stockQuantity: 12

    await component.adjustStock(row, 5);
    expect(mockCatalogApi.adjustVariantStock).toHaveBeenCalledWith('var-1', 5);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin', 'products'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin', 'inventory'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin', 'analytics', 'summary'] });
    expect(mockToast.success).toHaveBeenCalledWith(expect.stringContaining('+5'));

    mockCatalogApi.adjustVariantStock.mockClear();
    await component.adjustStock(row, -1);
    expect(mockCatalogApi.adjustVariantStock).toHaveBeenCalledWith('var-1', -1);

    mockCatalogApi.adjustVariantStock.mockClear();
    await component.adjustStock(row, 20);
    expect(mockCatalogApi.adjustVariantStock).toHaveBeenCalledWith('var-1', 20);

    // Zero-stock variant ignores -1 delta to avoid invalid negative stock request
    mockCatalogApi.adjustVariantStock.mockClear();
    const zeroRow = component.stockRows()[2]; // var-3, stockQuantity: 0
    await component.adjustStock(zeroRow, -1);
    expect(mockCatalogApi.adjustVariantStock).not.toHaveBeenCalled();
  });

  it('locks duplicate clicks per variant while an adjustment is in flight', async () => {
    let resolvePending!: () => void;
    mockCatalogApi.adjustVariantStock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolvePending = resolve;
        }),
    );

    createComponent();
    await flushQueries();

    const row = component.stockRows()[0];
    const first = component.adjustStock(row, 5);
    const secondDuplicate = component.adjustStock(row, 5);

    expect(component.isVariantPending('var-1')).toBe(true);
    expect(mockCatalogApi.adjustVariantStock).toHaveBeenCalledTimes(1);

    resolvePending();
    await Promise.all([first, secondDuplicate]);

    expect(component.isVariantPending('var-1')).toBe(false);
  });

  it('surfaces backend error toast and unlocks variant when stock adjustment fails', async () => {
    mockCatalogApi.adjustVariantStock.mockRejectedValue(
      new Error('Insufficient stock. Resulting stock quantity cannot be negative.'),
    );

    createComponent();
    await flushQueries();

    const row = component.stockRows()[0];
    await component.adjustStock(row, -1);

    expect(mockToast.error).toHaveBeenCalledWith(
      expect.stringContaining('Insufficient stock'),
    );
    expect(component.isVariantPending('var-1')).toBe(false);
  });

  it('bounds concurrent product detail hydration requests to INVENTORY_DETAIL_CONCURRENCY', async () => {
    const summaries = [1, 2, 3, 4, 5, 6].map((id) => makeSummary(id, `Product ${id}`));
    mockCatalogApi.list.mockResolvedValue({
      content: summaries,
      totalElements: 6,
      totalPages: 1,
      size: 10,
      number: 0,
    });

    let active = 0;
    let peak = 0;
    mockCatalogApi.getById.mockImplementation(async (id: number) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 10));
      active--;
      return makeDetail(id, `Product ${id}`, [
        {
          id: `var-${id}`,
          sku: `SKU-${id}`,
          colorName: 'Black',
          colorHex: '#000000',
          size: 'M',
          stockQuantity: 4,
        },
      ]);
    });

    createComponent();
    await flushQueries();

    expect(peak).toBeGreaterThan(0);
    expect(peak).toBeLessThanOrEqual(INVENTORY_DETAIL_CONCURRENCY);
    expect(component.stockRows().length).toBe(6);
  });

  it('supports server-side pagination and taxonomy filtering', async () => {
    mockCatalogApi.list.mockResolvedValue({
      content: [makeSummary(101, 'Linen Summer Shirt')],
      totalElements: 15,
      totalPages: 2,
      size: 10,
      number: 0,
    });

    createComponent();
    await flushQueries();

    component.nextPage();
    await flushQueries();

    expect(mockCatalogApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ active: true, page: 1, size: 10 }),
      expect.any(AbortSignal),
    );

    component.onDepartmentSelected('dept-1');
    await flushQueries();

    expect(component.pageIndex()).toBe(0);
    expect(mockCatalogApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        active: true,
        page: 0,
        departmentId: 'dept-1',
      }),
      expect.any(AbortSignal),
    );
  });

  it('renders error state with retry button when inventory list fails and never shows mock fallback', async () => {
    mockCatalogApi.list.mockRejectedValue(new Error('Backend unavailable'));

    createComponent();
    await flushQueries();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="inventory-error"]')).toBeTruthy();
    expect(el.textContent).toContain('Backend unavailable');
    expect(component.stockRows()).toEqual([]);
  });

  it('shows summary warning banner when global low-stock summary fails without blocking inventory table', async () => {
    mockAnalyticsApi.getSummary.mockRejectedValue(new Error('Summary timeout'));

    createComponent();
    await flushQueries();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="inventory-summary-error"]')).toBeTruthy();
    expect(el.querySelector('[data-testid="metric-global-low-stock"]')?.textContent).toContain('--');
    expect(component.stockRows().length).toBe(3);
  });
});
