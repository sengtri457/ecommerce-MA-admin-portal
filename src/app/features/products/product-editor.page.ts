import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { CatalogApi } from '../../api/catalog.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { applyFieldErrorsToForm, normalizeApiError } from '../../core/http/api-adapter';
import {
  ProductDetail,
  ProductImage,
  ProductRequest,
  ProductVariant,
  ProductVariantRequest,
  UpdateProductVariantRequest,
} from '../../models/product';
import { Category, Department, Subcategory } from '../../models/taxonomy';
import { ImageUploadComponent } from '../../shared/image-upload/image-upload.component';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';

const COLOR_HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;

@Component({
  selector: 'app-product-editor-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink, ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6 max-w-5xl mx-auto pb-12">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 text-xs text-neutral-500 mb-1">
            <a routerLink="/products" class="hover:underline">Products</a>
            <span>/</span>
            <span class="text-neutral-900 font-medium">{{ isEditMode() ? 'Edit Product' : 'New Product' }}</span>
          </div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">
            {{ isEditMode() ? 'Edit Product' : 'Create New Product' }}
          </h1>
          <p class="text-sm text-neutral-500 mt-1">
            Configure product catalog details, upload images via backend multipart storage, and manage variant SKUs.
          </p>
        </div>

        <div class="flex items-center gap-3">
          <a
            routerLink="/products"
            class="px-4 py-2 border border-neutral-300 text-neutral-700 hover:bg-neutral-50 font-medium text-xs rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </a>
          <button
            type="button"
            (click)="onSubmit()"
            [disabled]="isSubmitting() || form.invalid || taxonomyQuery.isLoadingError()"
            class="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 text-white font-medium text-xs rounded-lg hover:bg-neutral-800 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
            data-testid="submit-product-btn"
          >
            @if (isSubmitting()) {
              <span class="animate-spin text-xs">⟳</span>
              Saving...
            } @else {
              {{ isEditMode() ? 'Update Product' : 'Publish Product' }}
            }
          </button>
        </div>
      </div>

      @if (submitError()) {
        <div class="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800" data-testid="editor-error-banner">
          {{ submitError() }}
        </div>
      }

      @if (isEditMode() && productQuery.isLoading()) {
        <div class="p-8 bg-white border border-neutral-200 rounded-xl animate-pulse space-y-4">
          <div class="h-6 w-48 bg-neutral-200 rounded"></div>
          <div class="h-24 bg-neutral-100 rounded"></div>
        </div>
      } @else {
        <!-- Main Form Grid -->
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-6">
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <!-- Left Column (2 Cols): General Info & Variants -->
            <div class="lg:col-span-2 space-y-6">
              <!-- Basic Details Card -->
              <div class="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs space-y-4">
                <h2 class="text-sm font-semibold text-neutral-900 uppercase tracking-wider">General Information</h2>

                <!-- Product Title -->
                <div>
                  <label for="prod-title" class="block text-xs font-medium text-neutral-700 mb-1">Product Title *</label>
                  <input
                    id="prod-title"
                    type="text"
                    formControlName="title"
                    placeholder="e.g. Classic Cotton Oversized Tee"
                    class="w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                    [class.border-red-500]="form.get('title')?.touched && form.get('title')?.invalid"
                    [class.border-neutral-300]="!form.get('title')?.touched || form.get('title')?.valid"
                  />
                  @if (form.get('title')?.touched && form.get('title')?.errors?.['server']) {
                    <p class="text-xs text-red-600 mt-1">{{ form.get('title')?.errors?.['server'] }}</p>
                  } @else if (form.get('title')?.touched && form.get('title')?.hasError('required')) {
                    <p class="text-xs text-red-600 mt-1">Product title is required.</p>
                  }
                </div>

                <!-- Brand, Original Price & Discount Row -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label for="prod-brand" class="block text-xs font-medium text-neutral-700 mb-1">Brand *</label>
                    <input
                      id="prod-brand"
                      type="text"
                      formControlName="brand"
                      placeholder="e.g. ClothesDev"
                      class="w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                      [class.border-red-500]="form.get('brand')?.touched && form.get('brand')?.invalid"
                      [class.border-neutral-300]="!form.get('brand')?.touched || form.get('brand')?.valid"
                    />
                    @if (form.get('brand')?.touched && form.get('brand')?.errors?.['server']) {
                      <p class="text-xs text-red-600 mt-1">{{ form.get('brand')?.errors?.['server'] }}</p>
                    }
                  </div>

                  <div>
                    <label for="prod-original-price" class="block text-xs font-medium text-neutral-700 mb-1">Original Price ($ USD) *</label>
                    <input
                      id="prod-original-price"
                      type="number"
                      min="0.01"
                      step="0.01"
                      formControlName="originalPrice"
                      placeholder="0.00"
                      class="w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900 font-mono"
                      [class.border-red-500]="form.get('originalPrice')?.touched && form.get('originalPrice')?.invalid"
                      [class.border-neutral-300]="!form.get('originalPrice')?.touched || form.get('originalPrice')?.valid"
                    />
                    @if (form.get('originalPrice')?.touched && form.get('originalPrice')?.errors?.['server']) {
                      <p class="text-xs text-red-600 mt-1">{{ form.get('originalPrice')?.errors?.['server'] }}</p>
                    }
                  </div>

                  <div>
                    <label for="prod-discount" class="block text-xs font-medium text-neutral-700 mb-1">Discount (%) *</label>
                    <input
                      id="prod-discount"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      formControlName="discountPercent"
                      placeholder="0"
                      class="w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900 font-mono"
                      [class.border-red-500]="form.get('discountPercent')?.touched && form.get('discountPercent')?.invalid"
                      [class.border-neutral-300]="!form.get('discountPercent')?.touched || form.get('discountPercent')?.valid"
                    />
                  </div>
                </div>

                <!-- Description, Material & Care -->
                <div>
                  <label for="prod-desc" class="block text-xs font-medium text-neutral-700 mb-1">Description</label>
                  <textarea
                    id="prod-desc"
                    rows="3"
                    formControlName="description"
                    placeholder="Describe silhouette, drape, and fit..."
                    class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  ></textarea>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label for="prod-material" class="block text-xs font-medium text-neutral-700 mb-1">Material</label>
                    <input
                      id="prod-material"
                      type="text"
                      formControlName="material"
                      placeholder="e.g. 100% Organic Linen"
                      class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                    />
                  </div>
                  <div>
                    <label for="prod-care" class="block text-xs font-medium text-neutral-700 mb-1">Care Instructions</label>
                    <input
                      id="prod-care"
                      type="text"
                      formControlName="care"
                      placeholder="e.g. Cold gentle wash"
                      class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                    />
                  </div>
                </div>

                <!-- Merchandising Flags -->
                <div class="flex flex-wrap items-center gap-6 pt-1">
                  <label class="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
                    <input type="checkbox" formControlName="isNew" class="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900" />
                    <span>Mark as New Arrival</span>
                  </label>
                  <label class="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
                    <input type="checkbox" formControlName="isFeatured" class="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900" />
                    <span>Mark as Featured</span>
                  </label>
                </div>

                <!-- 3-Tier Catalog Taxonomy Hierarchy -->
                <div class="pt-3 border-t border-neutral-100 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <label class="block text-xs font-semibold text-neutral-800 uppercase tracking-wider">
                      Taxonomy Hierarchy *
                    </label>
                    @if (taxonomyQuery.isLoadingError()) {
                      <span class="text-[11px] text-red-600" role="alert" data-testid="taxonomy-error">
                        Could not load categories, so this product cannot be saved.
                        <button type="button" (click)="taxonomyQuery.refetch()" class="font-semibold underline cursor-pointer">Retry</button>
                      </span>
                    } @else if (taxonomyQuery.isLoading()) {
                      <span class="text-[11px] text-neutral-400 animate-pulse">Loading taxonomy...</span>
                    } @else {
                      <span class="text-[11px] text-neutral-400">Department &rarr; Category &rarr; Subcategory</span>
                    }
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label for="dept-select" class="block text-[11px] font-medium text-neutral-600 mb-1">Department</label>
                      <select
                        id="dept-select"
                        [ngModel]="selectedDepartmentId()"
                        (ngModelChange)="onDepartmentChange($event)"
                        [ngModelOptions]="{ standalone: true }"
                        class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                      >
                        <option value="">Select Dept...</option>
                        @for (dept of departments(); track dept.id) {
                          <option [value]="dept.id">{{ dept.name }}</option>
                        }
                      </select>
                    </div>

                    <div>
                      <label for="cat-select" class="block text-[11px] font-medium text-neutral-600 mb-1">Category</label>
                      <select
                        id="cat-select"
                        [ngModel]="selectedCategoryId()"
                        (ngModelChange)="onCategoryChange($event)"
                        [ngModelOptions]="{ standalone: true }"
                        [disabled]="!selectedDepartmentId() || availableCategories().length === 0"
                        class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900 disabled:bg-neutral-50 disabled:text-neutral-400"
                      >
                        <option value="">Select Category...</option>
                        @for (cat of availableCategories(); track cat.id) {
                          <option [value]="cat.id">{{ cat.name }}</option>
                        }
                      </select>
                    </div>

                    <div>
                      <label for="subcat-select" class="block text-[11px] font-medium text-neutral-600 mb-1">Subcategory *</label>
                      <select
                        id="subcat-select"
                        formControlName="subcategoryId"
                        (change)="onSubcategoryChange($any($event.target).value)"
                        class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900 disabled:bg-neutral-50 disabled:text-neutral-400"
                      >
                        <option value="">Select Subcategory...</option>
                        @for (sub of availableSubcategories(); track sub.id) {
                          <option [value]="sub.id">{{ sub.name }}</option>
                        }
                      </select>
                      @if (form.get('subcategoryId')?.touched && form.get('subcategoryId')?.errors?.['server']) {
                        <p class="text-[11px] text-red-600 mt-1">{{ form.get('subcategoryId')?.errors?.['server'] }}</p>
                      }
                    </div>
                  </div>
                </div>
              </div>

              <!-- Variants Card -->
              <div class="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs space-y-4">
                <div class="flex items-center justify-between border-b border-neutral-200 pb-3">
                  <div>
                    <h2 class="text-sm font-semibold text-neutral-900 uppercase tracking-wider">Product Variants &amp; Stock</h2>
                    <p class="text-xs text-neutral-500">Define SKUs, valid hex colors (#RRGGBB), sizes, stock, and optional price overrides.</p>
                  </div>
                  <button
                    type="button"
                    (click)="addVariant()"
                    class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg text-neutral-800 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 transition-colors cursor-pointer"
                  >
                    + Add Variant
                  </button>
                </div>

                <div class="space-y-3" formArrayName="variants">
                  @for (variantControl of variantsArray.controls; track $index) {
                    <div
                      [formGroupName]="$index"
                      class="p-4 border border-neutral-200 rounded-xl bg-neutral-50/50 space-y-3 relative"
                    >
                      <div class="flex items-center justify-between text-xs font-semibold text-neutral-700">
                        <span>Variant #{{ $index + 1 }}</span>
                        @if (variantsArray.length > 1) {
                          <button
                            type="button"
                            (click)="removeVariant($index)"
                            class="text-red-500 hover:text-red-700 text-xs font-medium cursor-pointer"
                          >
                            Remove
                          </button>
                        }
                      </div>

                      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label class="block text-[11px] font-medium text-neutral-600 mb-1">Color *</label>
                          <input
                            type="text"
                            formControlName="colorName"
                            placeholder="e.g. Jet Black"
                            class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                          />
                        </div>

                        <div>
                          <label class="block text-[11px] font-medium text-neutral-600 mb-1">Hex (#RRGGBB) *</label>
                          <div class="flex items-center gap-1.5">
                            <input
                              type="color"
                              formControlName="colorHex"
                              class="w-7 h-7 p-0.5 border border-neutral-300 rounded cursor-pointer bg-white"
                            />
                            <input
                              type="text"
                              formControlName="colorHex"
                              class="w-full px-2 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono bg-white uppercase"
                            />
                          </div>
                        </div>

                        <div>
                          <label class="block text-[11px] font-medium text-neutral-600 mb-1">Size *</label>
                          <input
                            type="text"
                            formControlName="size"
                            placeholder="M"
                            class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                          />
                        </div>

                        <div>
                          <label class="block text-[11px] font-medium text-neutral-600 mb-1">Stock *</label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            formControlName="stockQuantity"
                            placeholder="0"
                            class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                          />
                        </div>
                      </div>

                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label class="block text-[11px] font-medium text-neutral-600 mb-1">SKU *</label>
                          <input
                            type="text"
                            formControlName="sku"
                            placeholder="SKU-001"
                            class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                          />
                        </div>
                        <div>
                          <label class="block text-[11px] font-medium text-neutral-600 mb-1">Price Override ($ optional)</label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            formControlName="priceOverride"
                            placeholder="Uses base price"
                            class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                          />
                        </div>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </div>

            <!-- Right Column (1 Col): Media & Publishing -->
            <div class="space-y-6">
              <div class="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs space-y-4">
                <h2 class="text-sm font-semibold text-neutral-900 uppercase tracking-wider">Product Imagery</h2>
                <p class="text-xs text-neutral-500">
                  Selected JPEG/PNG/WebP files are uploaded securely via Spring Boot multipart API.
                </p>

                <app-image-upload
                  [existingImages]="visibleExistingImages()"
                  (filesChange)="onStagedFilesChanged($event)"
                  (removeExisting)="onExistingImageMarkedForRemoval($event)"
                />
              </div>

              <!-- Live Base Price & Summary Card -->
              <div class="bg-neutral-50 border border-neutral-200 rounded-xl p-5 space-y-3 text-xs">
                <h3 class="font-semibold text-neutral-900 uppercase tracking-wider">Publishing Summary</h3>
                <div class="flex items-center justify-between text-neutral-600">
                  <span>Computed Base Price:</span>
                  <span class="font-bold text-neutral-900 font-mono" data-testid="computed-base-price">
                    \${{ computedBasePrice() | number: '1.2-2' }}
                  </span>
                </div>
                <div class="flex items-center justify-between text-neutral-600">
                  <span>Total Variants:</span>
                  <span class="font-semibold text-neutral-900 font-mono">{{ variantsArray.length }}</span>
                </div>
                <div class="flex items-center justify-between text-neutral-600">
                  <span>Staged New Images:</span>
                  <span class="font-semibold text-neutral-900 font-mono">{{ stagedFiles().length }}</span>
                </div>
              </div>
            </div>
          </div>
        </form>
      }
    </div>
  `,
})
export class ProductEditorPage {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CatalogApi);
  private readonly taxonomyApi = inject(TaxonomyApi);
  private readonly router = inject(Router);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly id = input<string | undefined>();

  protected readonly isEditMode = computed(() => Boolean(this.id()));
  protected readonly isSubmitting = signal<boolean>(false);
  protected readonly submitError = signal<string | null>(null);

  protected readonly stagedFiles = signal<File[]>([]);
  protected readonly existingImages = signal<ProductImage[]>([]);
  protected readonly removedImageIds = signal<string[]>([]);
  private originalVariants: ProductVariant[] = [];

  readonly selectedDepartmentId = signal<string>('');
  readonly selectedCategoryId = signal<string>('');

  protected readonly taxonomyQuery = injectQuery(() => ({
    queryKey: ['admin', 'taxonomy', 'tree'],
    staleTime: 5 * 60 * 1000,
    queryFn: ({ signal: abortSignal }) => this.taxonomyApi.getTree(abortSignal),
  }));

  readonly departments = computed<Department[]>(() => this.taxonomyQuery.data() ?? []);

  readonly availableCategories = computed<Category[]>(() => {
    const deptId = this.selectedDepartmentId();
    if (!deptId) return [];
    const dept = this.departments().find((d) => d.id === deptId);
    return dept?.categories ?? [];
  });

  readonly availableSubcategories = computed<Subcategory[]>(() => {
    const catId = this.selectedCategoryId();
    if (!catId) return [];
    const cat = this.availableCategories().find((c) => c.id === catId);
    return cat?.subcategories ?? [];
  });

  protected readonly visibleExistingImages = computed<ProductImage[]>(() => {
    const removed = new Set(this.removedImageIds());
    return this.existingImages().filter((img) => !removed.has(img.id));
  });

  protected readonly form: FormGroup = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(255)]],
    brand: ['', [Validators.required, Validators.maxLength(100)]],
    description: [''],
    material: [''],
    care: [''],
    originalPrice: [0, [Validators.required, Validators.min(0.01)]],
    discountPercent: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
    isNew: [false],
    isFeatured: [false],
    subcategoryId: ['', [Validators.required]],
    variants: this.fb.array([]),
  });

  get variantsArray(): FormArray {
    return this.form.get('variants') as FormArray;
  }

  protected readonly productQuery = injectQuery(() => ({
    queryKey: ['admin', 'products', 'detail', this.id()],
    queryFn: ({ signal: abortSignal }) => this.api.getById(this.id()!, abortSignal),
    enabled: Boolean(this.id()),
  }));

  computedBasePrice(): number {
    const original = Number(this.form.get('originalPrice')?.value || 0);
    const discount = Math.min(100, Math.max(0, Number(this.form.get('discountPercent')?.value || 0)));
    if (!Number.isFinite(original) || original <= 0) {
      return 0;
    }
    return Math.round(original * (100 - discount)) / 100;
  }

  constructor() {
    effect(() => {
      const prod = this.productQuery.data();
      if (prod) {
        this.hydrateFromProduct(prod);
      }
    });

    effect(() => {
      const depts = this.departments();
      const subcatId = this.form.get('subcategoryId')?.value as string | undefined;
      if (subcatId && depts.length > 0 && !this.selectedDepartmentId()) {
        this.resolveHierarchyFromSubcategoryId(subcatId, depts);
      }
    });

    if (!this.id() && this.variantsArray.length === 0) {
      this.addVariant();
    }
  }

  private hydrateFromProduct(prod: ProductDetail): void {
    const subcatId = prod.subcategory?.id ?? '';
    this.form.patchValue({
      title: prod.title,
      brand: prod.brand,
      description: prod.description ?? '',
      material: prod.material ?? '',
      care: prod.care ?? '',
      originalPrice: prod.originalPrice ?? prod.basePrice,
      discountPercent: prod.discountPercent ?? 0,
      isNew: Boolean(prod.isNew),
      isFeatured: Boolean(prod.isFeatured),
      subcategoryId: subcatId,
    });

    this.existingImages.set(prod.images ?? []);
    this.removedImageIds.set([]);
    this.originalVariants = [...(prod.variants ?? [])];

    this.variantsArray.clear();
    if (this.originalVariants.length > 0) {
      for (const v of this.originalVariants) {
        this.variantsArray.push(this.createVariantGroup(v));
      }
    } else {
      this.addVariant();
    }

    const depts = this.departments();
    if (subcatId && depts.length > 0) {
      this.resolveHierarchyFromSubcategoryId(subcatId, depts);
    }
  }

  onDepartmentChange(deptId: string): void {
    this.selectedDepartmentId.set(deptId);
    this.selectedCategoryId.set('');
    this.form.patchValue({ subcategoryId: '' });
  }

  onCategoryChange(catId: string): void {
    this.selectedCategoryId.set(catId);
    this.form.patchValue({ subcategoryId: '' });
  }

  onSubcategoryChange(subcatId: string): void {
    this.form.patchValue({ subcategoryId: subcatId });
  }

  private resolveHierarchyFromSubcategoryId(subcatId: string, depts: Department[]): void {
    for (const d of depts) {
      for (const c of d.categories) {
        if (c.subcategories.some((s) => s.id === subcatId)) {
          this.selectedDepartmentId.set(d.id);
          this.selectedCategoryId.set(c.id);
          return;
        }
      }
    }
  }

  addVariant(initial?: Partial<ProductVariant>): void {
    const idx = this.variantsArray.length + 1;
    this.variantsArray.push(
      this.createVariantGroup({
        colorName: initial?.colorName || 'Jet Black',
        colorHex: initial?.colorHex || '#121212',
        size: initial?.size || 'M',
        sku: initial?.sku || `SKU-${Date.now().toString().slice(-4)}-${idx}`,
        stockQuantity: initial?.stockQuantity ?? 10,
        priceOverride: initial?.priceOverride ?? null,
      }),
    );
  }

  removeVariant(index: number): void {
    if (this.variantsArray.length > 1) {
      this.variantsArray.removeAt(index);
    }
  }

  private createVariantGroup(v?: Partial<ProductVariant>): FormGroup {
    return this.fb.group({
      id: [v?.id || ''],
      colorName: [v?.colorName || 'Jet Black', [Validators.required, Validators.maxLength(50)]],
      colorHex: [
        v?.colorHex || '#121212',
        [Validators.required, Validators.pattern(COLOR_HEX_PATTERN)],
      ],
      size: [v?.size || 'M', [Validators.required, Validators.maxLength(20)]],
      sku: [v?.sku || '', [Validators.required, Validators.maxLength(64)]],
      stockQuantity: [v?.stockQuantity ?? 0, [Validators.required, Validators.min(0)]],
      priceOverride: [v?.priceOverride ?? null, [Validators.min(0.01)]],
    });
  }

  onStagedFilesChanged(files: File[]): void {
    this.stagedFiles.set(files);
  }

  onExistingImageMarkedForRemoval(imageId: string): void {
    this.removedImageIds.update((list) => (list.includes(imageId) ? list : [...list, imageId]));
  }

  private findDuplicateSku(variants: Array<{ sku: string }>): string | null {
    const seen = new Set<string>();
    for (const v of variants) {
      const normalized = v.sku.trim().toUpperCase();
      if (seen.has(normalized)) {
        return v.sku.trim();
      }
      seen.add(normalized);
    }
    return null;
  }

  async onSubmit(): Promise<void> {
    if (this.taxonomyQuery.isLoadingError()) return;
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const rawVariants = (raw.variants || []) as Array<{
      id: string;
      sku: string;
      colorName: string;
      colorHex: string;
      size: string;
      stockQuantity: number;
      priceOverride: number | string | null;
    }>;

    const duplicateSku = this.findDuplicateSku(rawVariants);
    if (duplicateSku) {
      const msg = `Duplicate SKU "${duplicateSku}" detected. Every variant must have a unique SKU.`;
      this.submitError.set(msg);
      this.toast.error(msg);
      return;
    }

    const submittedIds = new Set(rawVariants.map((v) => v.id));
    const removedVariants = this.isEditMode()
      ? this.originalVariants.filter((v) => !submittedIds.has(v.id))
      : [];
    if (removedVariants.length > 0) {
      const confirmed = await this.confirmDialog.open({
        title: 'Delete variants',
        message: `Saving deletes these variants: ${removedVariants.map((v) => v.sku).join(', ')}.`,
        confirmText: 'Save and delete',
        cancelText: 'Keep editing',
        danger: true,
      });
      if (!confirmed) return;
    }

    this.isSubmitting.set(true);
    this.submitError.set(null);

    const parsedVariants: ProductVariantRequest[] = rawVariants.map((v) => ({
      sku: v.sku.trim(),
      colorName: v.colorName.trim(),
      colorHex: v.colorHex.trim().toUpperCase(),
      size: v.size.trim(),
      stockQuantity: Math.max(0, Math.floor(Number(v.stockQuantity))),
      ...(v.priceOverride !== null && v.priceOverride !== '' && Number(v.priceOverride) > 0
        ? { priceOverride: Number(v.priceOverride) }
        : {}),
    }));

    const productRequest: ProductRequest = {
      subcategoryId: raw.subcategoryId,
      title: raw.title.trim(),
      brand: raw.brand.trim(),
      ...(raw.description?.trim() ? { description: raw.description.trim() } : {}),
      ...(raw.material?.trim() ? { material: raw.material.trim() } : {}),
      ...(raw.care?.trim() ? { care: raw.care.trim() } : {}),
      originalPrice: Number(raw.originalPrice),
      discountPercent: Math.min(100, Math.max(0, Math.floor(Number(raw.discountPercent)))),
      isNew: Boolean(raw.isNew),
      isFeatured: Boolean(raw.isFeatured),
      ...(!this.isEditMode() ? { variants: parsedVariants } : {}),
    };

    try {
      if (!this.isEditMode()) {
        const created = await this.api.create(productRequest, this.stagedFiles());
        void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
        this.toast.success(`Product "${created.title}" published successfully.`);
        await this.router.navigate(['/products']);
        return;
      }

      // Edit mode: PUT core product + explicit variant & image sub-endpoints
      const productId = this.id()!;
      await this.api.update(productId, productRequest);

      const originalById = new Map(this.originalVariants.map((v) => [v.id, v]));

      // 1. Delete removed variants
      for (const removed of removedVariants) {
        await this.api.removeVariant(removed.id);
      }

      // 2. Add new variants & update modified variants (plus delta stock adjustments)
      for (let i = 0; i < rawVariants.length; i++) {
        const v = rawVariants[i];
        const req = parsedVariants[i];
        if (!v.id) {
          await this.api.addVariant(productId, req);
          continue;
        }

        const orig = originalById.get(v.id);
        if (!orig) continue;

        const metadataChanged =
          orig.sku !== req.sku ||
          orig.colorName !== req.colorName ||
          orig.colorHex.toUpperCase() !== req.colorHex.toUpperCase() ||
          orig.size !== req.size ||
          (orig.priceOverride ?? null) !== (req.priceOverride ?? null);

        if (metadataChanged) {
          const updateReq: UpdateProductVariantRequest = {
            sku: req.sku,
            colorName: req.colorName,
            colorHex: req.colorHex,
            size: req.size,
            priceOverride: req.priceOverride ?? null,
          };
          await this.api.updateVariant(v.id, updateReq);
        }

        const stockDelta = req.stockQuantity - orig.stockQuantity;
        if (stockDelta !== 0) {
          await this.api.adjustVariantStock(v.id, stockDelta);
        }
      }

      // 3. Remove deleted images & upload staged new images
      for (const imageId of this.removedImageIds()) {
        await this.api.removeImage(imageId);
      }
      if (this.stagedFiles().length > 0) {
        await this.api.addImages(productId, this.stagedFiles());
      }

      void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'products', 'detail', productId] });
      this.toast.success(`Product "${productRequest.title}" updated successfully.`);
      await this.router.navigate(['/products']);
    } catch (err: unknown) {
      const apiErr = normalizeApiError(err);
      applyFieldErrorsToForm(this.form, apiErr);
      this.submitError.set(apiErr.message);
      this.toast.error(apiErr.message);

      if (this.isEditMode()) {
        // Re-sync detail from backend on partial edit failure
        void this.qc.invalidateQueries({ queryKey: ['admin', 'products', 'detail', this.id()] });
      }
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
