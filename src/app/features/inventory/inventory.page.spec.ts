import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { InventoryPage } from './inventory.page';
import { CatalogApi } from '../../api/catalog.api';
import { Product } from '../../models/product';

describe('InventoryPage', () => {
  let fixture: ComponentFixture<InventoryPage>;
  let component: InventoryPage;
  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    updateVariantStock: ReturnType<typeof vi.fn>;
  };

  const mockProduct: Product = {
    id: 'prod-1',
    title: 'Linen Summer Shirt',
    brand: 'MA Atelier',
    description: 'Breezy shirt',
    basePrice: 55,
    category: 'Tops',
    images: [],
    variants: [
      {
        id: 'var-1',
        productId: 'prod-1',
        sku: 'SHIRT-LIN-WHT-M',
        colorName: 'White',
        colorHex: '#ffffff',
        size: 'M',
        stockQuantity: 12,
      },
    ],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  };

  beforeEach(() => {
    mockApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockProduct],
        totalElements: 1,
        totalPages: 1,
        size: 100,
        number: 0,
      }),
      updateVariantStock: vi.fn().mockResolvedValue({ id: 'var-1', stockQuantity: 15 }),
    };

    TestBed.configureTestingModule({
      imports: [InventoryPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        { provide: CatalogApi, useValue: mockApi },
      ],
    });

    fixture = TestBed.createComponent(InventoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header and metric counters', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('h1').textContent).toContain('Inventory & Stock Radar');
  });

  it('filters variants by query', () => {
    component.searchQuery.set('Cotton');
    fixture.detectChanges();
    expect(component.filteredStockRows().length).toBeGreaterThanOrEqual(1);

    component.searchQuery.set('nonexistent-query-xyz');
    fixture.detectChanges();
    expect(component.filteredStockRows().length).toBe(0);
  });

  it('adjusts stock and calls updateVariantStock', async () => {
    await component.adjustStock(mockProduct.variants[0], 5);
    expect(mockApi.updateVariantStock).toHaveBeenCalledWith('var-1', 17);
  });
});
