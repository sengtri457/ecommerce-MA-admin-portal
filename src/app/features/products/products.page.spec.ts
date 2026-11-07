import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ProductsPage } from './products.page';
import { CatalogApi } from '../../api/catalog.api';
import { Product } from '../../models/product';

describe('ProductsPage', () => {
  let fixture: ComponentFixture<ProductsPage>;
  let component: ProductsPage;
  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    updateVariantStock: ReturnType<typeof vi.fn>;
  };

  const mockProduct: Product = {
    id: 'prod-001',
    title: 'Classic Cotton Oversized Tee',
    description: 'Heavyweight organic cotton.',
    basePrice: 18.0,
    category: 'Tops',
    images: ['https://example.com/tee.jpg'],
    variants: [
      {
        id: 'var-101',
        productId: 'prod-001',
        colorName: 'Pure White',
        colorHex: '#FFFFFF',
        size: 'S',
        sku: 'TEE-WHT-S',
        stockQuantity: 10,
      },
    ],
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-05T14:20:00Z',
  };

  beforeEach(() => {
    mockApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockProduct],
        totalElements: 1,
        totalPages: 1,
        size: 50,
        number: 0,
      }),
      getById: vi.fn().mockResolvedValue(mockProduct),
      updateVariantStock: vi.fn().mockResolvedValue({
        ...mockProduct.variants[0],
        stockQuantity: 20,
      }),
    };

    TestBed.configureTestingModule({
      imports: [ProductsPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        { provide: CatalogApi, useValue: mockApi },
      ],
    });

    fixture = TestBed.createComponent(ProductsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header, category tabs, and Add Product button', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('h1').textContent).toContain('Products & Inventory');

    const tabs = el.querySelectorAll('nav button');
    expect(tabs.length).toBe(6); // ALL + 5 categories

    const addBtn = el.querySelector('a[href="/products/new"]');
    expect(addBtn).toBeTruthy();
  });

  it('calls api.list on initialization', () => {
    expect(mockApi.list).toHaveBeenCalled();
  });

  it('updates selectedCategory when category tab is clicked', () => {
    component.onCategorySelected('Outerwear');
    expect(component['selectedCategory']()).toBe('Outerwear');
  });

  it('opens variant stock matrix drawer when a product is clicked', () => {
    expect(component['selectedProduct']()).toBeNull();

    component.onProductSelected(mockProduct);
    fixture.detectChanges();

    expect(component['selectedProduct']()).toEqual(mockProduct);
    const drawerTitle = fixture.nativeElement.querySelector('#stock-drawer-title');
    expect(drawerTitle.textContent).toContain('Classic Cotton Oversized Tee');

    component.closeDrawer();
    fixture.detectChanges();
    expect(component['selectedProduct']()).toBeNull();
  });

  it('triggers updateVariantStock mutation when stock is committed', async () => {
    component.onProductSelected(mockProduct);
    fixture.detectChanges();

    await component.onVariantStockCommit({ variantId: 'var-101', newStock: 20 });
    expect(mockApi.updateVariantStock).toHaveBeenCalledWith('var-101', 20);
  });
});
