import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CategoriesPage } from './categories.page';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { Department } from '../../models/taxonomy';

describe('CategoriesPage', () => {
  let fixture: ComponentFixture<CategoriesPage>;
  let component: CategoriesPage;
  let mockTaxonomyApi: {
    getTree: ReturnType<typeof vi.fn>;
    createCategory: ReturnType<typeof vi.fn>;
    createSubcategory: ReturnType<typeof vi.fn>;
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

  beforeEach(() => {
    mockTaxonomyApi = {
      getTree: vi.fn().mockResolvedValue(mockTree),
      createCategory: vi.fn().mockResolvedValue({ id: 'cat-new', name: 'Shoes' }),
      createSubcategory: vi.fn().mockResolvedValue({ id: 'sub-new', name: 'Knitwear' }),
    };

    TestBed.configureTestingModule({
      imports: [CategoriesPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        { provide: TaxonomyApi, useValue: mockTaxonomyApi },
      ],
    });

    fixture = TestBed.createComponent(CategoriesPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header and categories count', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('h1').textContent).toContain('Product Categories');
    expect(component.categories().length).toBeGreaterThanOrEqual(1);
  });

  it('filters categories when search query changes', () => {
    component.searchQuery.set('clothing');
    fixture.detectChanges();

    const filtered = component.filteredCategories();
    expect(filtered.some((c) => c.name.toLowerCase().includes('clothing'))).toBe(true);
  });

  it('opens add category modal and submits new category', async () => {
    component.openAddModal();
    expect(component.showAddModal()).toBe(true);

    component.newCatName = 'Silk Shawls';
    await component.saveNewCategory();

    expect(mockTaxonomyApi.createCategory).toHaveBeenCalledWith(
      expect.any(String),
      'Silk Shawls'
    );
  });

  it('opens add subcategory modal and submits new subcategory', async () => {
    component.openAddSubModal('cat-1');
    expect(component.showAddSubModal()).toBe(true);
    expect(component.selectedCatIdForSub).toBe('cat-1');

    component.newSubName = 'Knitwear';
    await component.saveNewSubcategory();

    expect(mockTaxonomyApi.createSubcategory).toHaveBeenCalledWith('cat-1', 'Knitwear');
  });
});
