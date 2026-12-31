import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CategoriesPage } from './categories.page';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { ApiError } from '../../core/http/api-response.model';
import { Department } from '../../models/taxonomy';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';

describe('CategoriesPage', () => {
  let fixture: ComponentFixture<CategoriesPage>;
  let component: CategoriesPage;
  let toast: ToastService;
  let confirmDialogMock: { open: ReturnType<typeof vi.fn> };
  let mockTaxonomyApi: {
    getTree: ReturnType<typeof vi.fn>;
    createDepartment: ReturnType<typeof vi.fn>;
    updateDepartment: ReturnType<typeof vi.fn>;
    deleteDepartment: ReturnType<typeof vi.fn>;
    createCategory: ReturnType<typeof vi.fn>;
    updateCategory: ReturnType<typeof vi.fn>;
    deleteCategory: ReturnType<typeof vi.fn>;
    createSubcategory: ReturnType<typeof vi.fn>;
    updateSubcategory: ReturnType<typeof vi.fn>;
    deleteSubcategory: ReturnType<typeof vi.fn>;
  };

  const mockTree: Department[] = [
    {
      id: 'dept-1',
      slug: 'women',
      name: 'Women',
      categories: [
        {
          id: 'cat-1',
          departmentId: 'dept-1',
          slug: 'clothing',
          name: 'Clothing',
          subcategories: [
            { id: 'sub-1', categoryId: 'cat-1', slug: 'tops', name: 'Tops' },
          ],
        },
      ],
    },
  ];

  beforeEach(async () => {
    confirmDialogMock = {
      open: vi.fn().mockResolvedValue(true),
    };

    mockTaxonomyApi = {
      getTree: vi.fn().mockResolvedValue(mockTree),
      createDepartment: vi.fn().mockResolvedValue({ id: 'dept-new', slug: 'kids', name: 'Kids', categories: [] }),
      updateDepartment: vi.fn().mockResolvedValue({ id: 'dept-1', slug: 'women', name: 'Womenswear', categories: [] }),
      deleteDepartment: vi.fn().mockResolvedValue(undefined),
      createCategory: vi.fn().mockResolvedValue({ id: 'cat-new', departmentId: 'dept-1', slug: 'silk-shawls', name: 'Silk Shawls', subcategories: [] }),
      updateCategory: vi.fn().mockResolvedValue({ id: 'cat-1', departmentId: 'dept-1', slug: 'clothing', name: 'Apparel', subcategories: [] }),
      deleteCategory: vi.fn().mockResolvedValue(undefined),
      createSubcategory: vi.fn().mockResolvedValue({ id: 'sub-new', categoryId: 'cat-1', slug: 'knitwear', name: 'Knitwear' }),
      updateSubcategory: vi.fn().mockResolvedValue({ id: 'sub-1', categoryId: 'cat-1', slug: 'tops', name: 'Blouses' }),
      deleteSubcategory: vi.fn().mockResolvedValue(undefined),
    };

    await TestBed.configureTestingModule({
      imports: [CategoriesPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: TaxonomyApi, useValue: mockTaxonomyApi },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoriesPage);
    component = fixture.componentInstance;
    toast = TestBed.inject(ToastService);
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();
  });

  it('renders backend taxonomy without mock fallback and links View Items to /products?categoryId=...', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toContain('Product Categories');
    expect(component.categories()).toHaveLength(1);
    const link = el.querySelector('[data-testid="view-items-link-cat-1"]');
    expect(link?.getAttribute('href')).toBe('/products?categoryId=cat-1');
  });

  it('shows empty state (never INITIAL_MOCK_TAXONOMY) when backend returns []', async () => {
    mockTaxonomyApi.getTree.mockResolvedValueOnce([]);
    await (component as any).taxonomyQuery.refetch();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    expect(component.departments()).toEqual([]);
    expect(fixture.nativeElement.querySelector('[data-testid="categories-empty"]')).toBeTruthy();
  });

  it('creates category with verified CategoryRequest (departmentId) and subcategory with categoryId', async () => {
    component.openCategoryModal();
    expect(component.showAddModal()).toBe(true);
    component.categoryForm.patchValue({ departmentId: 'dept-1', name: 'Silk Shawls' });
    await component.saveCategory();
    expect(mockTaxonomyApi.createCategory).toHaveBeenCalledWith({
      departmentId: 'dept-1',
      name: 'Silk Shawls',
    });

    component.openSubcategoryModal('cat-1');
    expect(component.showAddSubModal()).toBe(true);
    component.subcategoryForm.patchValue({ categoryId: 'cat-1', name: 'Knitwear' });
    await component.saveSubcategory();
    expect(mockTaxonomyApi.createSubcategory).toHaveBeenCalledWith({
      categoryId: 'cat-1',
      name: 'Knitwear',
    });
  });

  it('confirms delete and surfaces 409 Conflict error toast when category is non-empty', async () => {
    const errorSpy = vi.spyOn(toast, 'error');
    mockTaxonomyApi.deleteCategory.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'CONFLICT',
        message: 'Cannot delete a category that still contains subcategories.',
      }),
    );

    await component.confirmDeleteCategory(component.categories()[0]);

    expect(confirmDialogMock.open).toHaveBeenCalledTimes(1);
    expect(mockTaxonomyApi.deleteCategory).toHaveBeenCalledWith('cat-1');
    expect(errorSpy).toHaveBeenCalledWith(
      'Cannot delete a category that still contains subcategories.',
    );
  });

  it('maps 400 VALIDATION_ERROR details onto categoryForm controls', async () => {
    mockTaxonomyApi.createCategory.mockRejectedValueOnce(
      new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        fieldErrors: { name: 'Category name is required.' },
      }),
    );

    component.openCategoryModal();
    component.categoryForm.patchValue({ departmentId: 'dept-1', name: 'Bad' });
    await component.saveCategory();

    expect(component.categoryForm.controls.name.errors?.['server']).toBe(
      'Category name is required.',
    );
  });
});
