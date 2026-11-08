import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ProductEditorPage } from './product-editor.page';
import { CatalogApi } from '../../api/catalog.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { Product } from '../../models/product';
import { Department } from '../../models/taxonomy';

describe('ProductEditorPage', () => {
  let fixture: ComponentFixture<ProductEditorPage>;
  let component: ProductEditorPage;
  let mockApi: {
    getById: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  let mockTaxonomyApi: {
    getTree: ReturnType<typeof vi.fn>;
  };

  const mockTaxonomyTree: Department[] = [
    {
      id: 'dept-1',
      slug: 'women',
      name: 'Women',
      categories: [
        {
          id: 'cat-101',
          departmentId: 'dept-1',
          slug: 'clothing',
          name: 'Clothing',
          subcategories: [
            { id: 'subcat-1001', categoryId: 'cat-101', slug: 'tops', name: 'Tops & Tees' },
          ],
        },
      ],
    },
  ];

  const mockProduct: Product = {
    id: 'prod-001',
    title: 'Classic Cotton Oversized Tee',
    description: 'Heavyweight organic cotton.',
    basePrice: 18.0,
    category: 'Tops',
    subcategoryId: 'subcat-1001',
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
      getById: vi.fn().mockResolvedValue(mockProduct),
      create: vi.fn().mockResolvedValue(mockProduct),
      update: vi.fn().mockResolvedValue(mockProduct),
    };

    mockTaxonomyApi = {
      getTree: vi.fn().mockResolvedValue(mockTaxonomyTree),
    };

    TestBed.configureTestingModule({
      imports: [ProductEditorPage],
      providers: [
        provideRouter([{ path: 'products', component: class {} as any }]),
        provideTanStackQuery(new QueryClient()),
        { provide: CatalogApi, useValue: mockApi },
        { provide: TaxonomyApi, useValue: mockTaxonomyApi },
      ],
    });

    fixture = TestBed.createComponent(ProductEditorPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('initializes in create mode with one default variant row', () => {
    expect(component['isEditMode']()).toBe(false);
    expect(component.variantsArray.length).toBe(1);
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Create New Product');
  });

  it('validates required fields', () => {
    const form = component['form'];
    form.patchValue({
      title: '',
      description: '',
      basePrice: -5,
    });

    expect(form.get('title')?.valid).toBe(false);
    expect(form.get('description')?.valid).toBe(false);
    expect(form.get('basePrice')?.valid).toBe(false);
    expect(form.invalid).toBe(true);
  });

  it('allows adding and removing variants', () => {
    expect(component.variantsArray.length).toBe(1);

    component.addVariant({ colorName: 'Sage Green', size: 'L' });
    expect(component.variantsArray.length).toBe(2);

    component.removeVariant(1);
    expect(component.variantsArray.length).toBe(1);
  });

  it('submits valid new product payload to api.create', async () => {
    const form = component['form'];
    form.patchValue({
      title: 'Minimalist Relaxed Fit Linen Shirt',
      description: '100% organic linen shirt.',
      basePrice: 32.0,
      category: 'Tops',
    });

    await component.onSubmit();

    expect(mockApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Minimalist Relaxed Fit Linen Shirt',
        basePrice: 32.0,
      })
    );
  });

  it('handles cascaded taxonomy department and category selection', async () => {
    await fixture.whenStable();
    fixture.detectChanges();

    component.onDepartmentChange('dept-1');
    expect(component.selectedDepartmentId()).toBe('dept-1');
    expect(component.availableCategories().length).toBeGreaterThanOrEqual(1);
    expect(component.availableCategories().some((c) => c.id === 'cat-101')).toBe(true);

    component.onCategoryChange('cat-101');
    expect(component.selectedCategoryId()).toBe('cat-101');
    expect(component.availableSubcategories().length).toBeGreaterThanOrEqual(1);
    expect(component.availableSubcategories().some((s) => s.id === 'subcat-1001')).toBe(true);

    component.onSubcategoryChange('subcat-1001');
    expect(component['form'].get('subcategoryId')?.value).toBe('subcat-1001');
  });
});
