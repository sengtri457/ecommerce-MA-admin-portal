import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ProductEditorPage } from './product-editor.page';
import { CatalogApi } from '../../api/catalog.api';
import { Product } from '../../models/product';

describe('ProductEditorPage', () => {
  let fixture: ComponentFixture<ProductEditorPage>;
  let component: ProductEditorPage;
  let mockApi: {
    getById: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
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
      getById: vi.fn().mockResolvedValue(mockProduct),
      create: vi.fn().mockResolvedValue(mockProduct),
      update: vi.fn().mockResolvedValue(mockProduct),
    };

    TestBed.configureTestingModule({
      imports: [ProductEditorPage],
      providers: [
        provideRouter([{ path: 'products', component: class {} as any }]),
        provideTanStackQuery(new QueryClient()),
        { provide: CatalogApi, useValue: mockApi },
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
        category: 'Tops',
      })
    );
  });
});
