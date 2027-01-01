import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ProductEditorPage } from './product-editor.page';
import { CatalogApi } from '../../api/catalog.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { ApiError } from '../../core/http/api-response.model';
import { ProductDetail } from '../../models/product';
import { Department } from '../../models/taxonomy';

describe('ProductEditorPage', () => {
  let fixture: ComponentFixture<ProductEditorPage>;
  let component: ProductEditorPage;
  let mockApi: {
    getById: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    addVariant: ReturnType<typeof vi.fn>;
    updateVariant: ReturnType<typeof vi.fn>;
    adjustVariantStock: ReturnType<typeof vi.fn>;
    removeVariant: ReturnType<typeof vi.fn>;
    addImages: ReturnType<typeof vi.fn>;
    removeImage: ReturnType<typeof vi.fn>;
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

  const mockProduct: ProductDetail = {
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
    reviewCount: 12,
    isNew: true,
    isFeatured: false,
    images: [
      { id: 'img-1', imageUrl: 'https://example.com/tee.jpg', displayOrder: 0 },
    ],
    subcategory: {
      id: 'subcat-1001',
      name: 'Tops & Tees',
      slug: 'tops',
    },
    variants: [
      {
        id: 'var-101',
        sku: 'TEE-WHT-S',
        colorName: 'Pure White',
        colorHex: '#FFFFFF',
        size: 'S',
        stockQuantity: 10,
        priceOverride: null,
      },
      {
        id: 'var-102',
        sku: 'TEE-BLK-M',
        colorName: 'Jet Black',
        colorHex: '#121212',
        size: 'M',
        stockQuantity: 5,
        priceOverride: null,
      },
    ],
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-05T14:20:00Z',
  };

  const confirmOpen = vi.fn();

  beforeEach(async () => {
    confirmOpen.mockReset().mockResolvedValue(true);
    mockApi = {
      getById: vi.fn().mockResolvedValue(mockProduct),
      create: vi.fn().mockResolvedValue(mockProduct),
      update: vi.fn().mockResolvedValue(mockProduct),
      addVariant: vi.fn().mockResolvedValue({
        id: 'var-999',
        sku: 'TEE-GRN-L',
        colorName: 'Sage',
        colorHex: '#8A9A86',
        size: 'L',
        stockQuantity: 7,
      }),
      updateVariant: vi.fn().mockResolvedValue(mockProduct.variants[0]),
      adjustVariantStock: vi.fn().mockResolvedValue(undefined),
      removeVariant: vi.fn().mockResolvedValue(undefined),
      addImages: vi.fn().mockResolvedValue([]),
      removeImage: vi.fn().mockResolvedValue(undefined),
    };

    mockTaxonomyApi = {
      getTree: vi.fn().mockResolvedValue(mockTaxonomyTree),
    };

    TestBed.configureTestingModule({
      imports: [ProductEditorPage],
      providers: [
        provideRouter([{ path: 'products', component: class {} as any }]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: CatalogApi, useValue: mockApi },
        { provide: TaxonomyApi, useValue: mockTaxonomyApi },
        { provide: ConfirmDialogService, useValue: { open: confirmOpen } },
      ],
    });

    fixture = TestBed.createComponent(ProductEditorPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await vi.waitFor(() => expect(component.departments().length).toBe(1), { timeout: 4000 });
    fixture.detectChanges();
  });

  it('initializes in create mode with one default variant row and live taxonomy', () => {
    expect(component['isEditMode']()).toBe(false);
    expect(component.variantsArray.length).toBe(1);
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Create New Product');
    expect(component.departments().length).toBe(1);
  });

  it('validates required backend fields and hex color format', () => {
    const form = component['form'];
    form.patchValue({
      title: '',
      brand: '',
      subcategoryId: '',
      originalPrice: 0,
      discountPercent: 120,
    });
    component.variantsArray.at(0).patchValue({ colorHex: 'invalid' });

    expect(form.get('title')?.valid).toBe(false);
    expect(form.get('brand')?.valid).toBe(false);
    expect(form.get('subcategoryId')?.valid).toBe(false);
    expect(form.get('originalPrice')?.valid).toBe(false);
    expect(form.get('discountPercent')?.valid).toBe(false);
    expect(component.variantsArray.at(0).get('colorHex')?.valid).toBe(false);
    expect(form.invalid).toBe(true);
  });

  it('computes live basePrice preview from originalPrice and discountPercent', () => {
    component['form'].patchValue({ originalPrice: 50, discountPercent: 20 });
    expect(component.computedBasePrice()).toBe(40);
  });

  it('blocks submission client-side when duplicate SKUs exist', async () => {
    component['form'].patchValue({
      title: 'Minimalist Shirt',
      brand: 'MA Atelier',
      subcategoryId: 'subcat-1001',
      originalPrice: 30,
      discountPercent: 0,
    });
    component.variantsArray.at(0).patchValue({ sku: 'DUP-SKU' });
    component.addVariant({ sku: 'dup-sku' });

    await component.onSubmit();

    expect(mockApi.create).not.toHaveBeenCalled();
    expect(component['submitError']()).toContain('Duplicate SKU');
  });

  it('submits multipart ProductRequest and staged files via api.create in create mode', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'look.jpg', { type: 'image/jpeg' });
    component.onStagedFilesChanged([file]);

    component['form'].patchValue({
      title: 'Minimalist Relaxed Fit Linen Shirt',
      brand: 'MA Atelier',
      description: '100% organic linen shirt.',
      originalPrice: 40.0,
      discountPercent: 10,
      subcategoryId: 'subcat-1001',
      isNew: true,
    });
    component.variantsArray.at(0).patchValue({
      sku: 'LINEN-BLK-M',
      colorName: 'Jet Black',
      colorHex: '#121212',
      size: 'M',
      stockQuantity: 15,
    });

    await component.onSubmit();

    expect(mockApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Minimalist Relaxed Fit Linen Shirt',
        brand: 'MA Atelier',
        subcategoryId: 'subcat-1001',
        originalPrice: 40,
        discountPercent: 10,
        isNew: true,
        variants: [
          expect.objectContaining({
            sku: 'LINEN-BLK-M',
            colorHex: '#121212',
            stockQuantity: 15,
          }),
        ],
      }),
      [file],
    );
  });

  it('handles cascaded 3-tier taxonomy selection', () => {
    component.onDepartmentChange('dept-1');
    expect(component.selectedDepartmentId()).toBe('dept-1');
    expect(component.availableCategories().some((c) => c.id === 'cat-101')).toBe(true);

    component.onCategoryChange('cat-101');
    expect(component.selectedCategoryId()).toBe('cat-101');
    expect(component.availableSubcategories().some((s) => s.id === 'subcat-1001')).toBe(true);

    component.onSubcategoryChange('subcat-1001');
    expect(component['form'].get('subcategoryId')?.value).toBe('subcat-1001');
  });

  it('orchestrates PUT product + variant diff + delta stock + image diff in edit mode', async () => {
    fixture.componentRef.setInput('id', '101');
    fixture.detectChanges();
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(component.variantsArray.length).toBe(2);
      },
      { timeout: 4000 },
    );

    expect(component['isEditMode']()).toBe(true);
    expect(component.variantsArray.length).toBe(2);

    // 1. Modify variant 0 metadata + stock (10 -> 14 = delta +4)
    component.variantsArray.at(0).patchValue({
      colorName: 'Ivory White',
      stockQuantity: 14,
    });
    // 2. Remove variant 1 (var-102)
    component.removeVariant(1);
    // 3. Add a brand new variant
    component.addVariant({
      sku: 'TEE-GRN-L',
      colorName: 'Sage',
      colorHex: '#8A9A86',
      size: 'L',
      stockQuantity: 7,
    });
    // 4. Mark existing image for removal & stage 1 new image
    component.onExistingImageMarkedForRemoval('img-1');
    const newImg = new File([new Uint8Array([9])], 'new.png', { type: 'image/png' });
    component.onStagedFilesChanged([newImg]);

    confirmOpen.mockResolvedValueOnce(false);
    await component.onSubmit();
    expect(mockApi.update).not.toHaveBeenCalled();

    await component.onSubmit();
    expect(mockApi.update).toHaveBeenCalledWith(
      '101',
      expect.objectContaining({
        material: mockProduct.material,
        care: mockProduct.care,
        isNew: mockProduct.isNew,
        isFeatured: mockProduct.isFeatured,
      }),
    );

    expect(mockApi.update).toHaveBeenCalledWith(
      '101',
      expect.not.objectContaining({ variants: expect.anything() }),
    );
    expect(mockApi.removeVariant).toHaveBeenCalledWith('var-102');
    expect(mockApi.updateVariant).toHaveBeenCalledWith(
      'var-101',
      expect.objectContaining({ colorName: 'Ivory White' }),
    );
    expect(mockApi.adjustVariantStock).toHaveBeenCalledWith('var-101', 4);
    expect(mockApi.addVariant).toHaveBeenCalledWith(
      '101',
      expect.objectContaining({ sku: 'TEE-GRN-L', stockQuantity: 7 }),
    );
    expect(mockApi.removeImage).toHaveBeenCalledWith('img-1');
    expect(mockApi.addImages).toHaveBeenCalledWith('101', [newImg]);
  });

  it('shows an error and blocks saving when categories fail to load', async () => {
    mockTaxonomyApi.getTree.mockRejectedValue(new Error('down'));
    TestBed.inject(QueryClient).clear();
    fixture = TestBed.createComponent(ProductEditorPage);
    component = fixture.componentInstance;
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[data-testid="taxonomy-error"]')).toBeTruthy();
      },
      { timeout: 4000 },
    );
    component['form'].patchValue({
      title: 'Shirt', brand: 'ClothesDev', subcategoryId: 'subcat-1001', originalPrice: 25,
    });
    await component.onSubmit();

    expect(mockApi.create).not.toHaveBeenCalled();
  });

  it('maps backend 400 validation field errors onto matching form controls', async () => {
    mockApi.create.mockRejectedValueOnce(
      new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fieldErrors: {
          title: 'Title already exists',
        },
      }),
    );

    component['form'].patchValue({
      title: 'Duplicate Title',
      brand: 'MA Atelier',
      subcategoryId: 'subcat-1001',
      originalPrice: 25,
      discountPercent: 0,
    });
    component.variantsArray.at(0).patchValue({ sku: 'SKU-OK-1' });

    await component.onSubmit();
    fixture.detectChanges();

    expect(component['form'].get('title')?.errors?.['server']).toBe('Title already exists');
    expect(component['submitError']()).toBe('Validation failed');
  });
});
