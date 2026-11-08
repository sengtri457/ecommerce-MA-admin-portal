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
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { CatalogApi } from '../../api/catalog.api';
import { Product, ProductVariant } from '../../models/product';
import { ImageUploadComponent } from '../../shared/image-upload/image-upload.component';

@Component({
  selector: 'app-product-editor-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ImageUploadComponent],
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
            Configure product catalog info, upload media, and manage variant SKU inventory.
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
            [disabled]="isSubmitting() || form.invalid"
            class="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 text-white font-medium text-xs rounded-lg hover:bg-neutral-800 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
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
                @if (form.get('title')?.touched && form.get('title')?.hasError('required')) {
                  <p class="text-xs text-red-600 mt-1">Product title is required.</p>
                }
              </div>

              <!-- Description -->
              <div>
                <label for="prod-desc" class="block text-xs font-medium text-neutral-700 mb-1">Description *</label>
                <textarea
                  id="prod-desc"
                  rows="3"
                  formControlName="description"
                  placeholder="Describe materials, cut, fabric weight, care instructions..."
                  class="w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  [class.border-red-500]="form.get('description')?.touched && form.get('description')?.invalid"
                  [class.border-neutral-300]="!form.get('description')?.touched || form.get('description')?.valid"
                ></textarea>
                @if (form.get('description')?.touched && form.get('description')?.hasError('required')) {
                  <p class="text-xs text-red-600 mt-1">Description is required.</p>
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <!-- Base Price -->
                <div>
                  <label for="prod-price" class="block text-xs font-medium text-neutral-700 mb-1">Base Price ($ USD) *</label>
                  <input
                    id="prod-price"
                    type="number"
                    min="0"
                    step="0.01"
                    formControlName="basePrice"
                    placeholder="0.00"
                    class="w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900 font-mono"
                    [class.border-red-500]="form.get('basePrice')?.touched && form.get('basePrice')?.invalid"
                    [class.border-neutral-300]="!form.get('basePrice')?.touched || form.get('basePrice')?.valid"
                  />
                  @if (form.get('basePrice')?.touched && form.get('basePrice')?.hasError('min')) {
                    <p class="text-xs text-red-600 mt-1">Price cannot be negative.</p>
                  }
                </div>

                <!-- Category -->
                <div>
                  <label for="prod-cat" class="block text-xs font-medium text-neutral-700 mb-1">Category *</label>
                  <select
                    id="prod-cat"
                    formControlName="category"
                    class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  >
                    <option value="Tops">Tops</option>
                    <option value="Bottoms">Bottoms</option>
                    <option value="Outerwear">Outerwear</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Footwear">Footwear</option>
                  </select>
                </div>
              </div>
            </div>

            <!-- Variants Card -->
            <div class="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs space-y-4">
              <div class="flex items-center justify-between border-b border-neutral-200 pb-3">
                <div>
                  <h2 class="text-sm font-semibold text-neutral-900 uppercase tracking-wider">Product Variants & Stock</h2>
                  <p class="text-xs text-neutral-500">Add colorways, sizes, and initial warehouse quantities.</p>
                </div>
                <button
                  type="button"
                  (click)="addVariant()"
                  class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg text-neutral-800 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 transition-colors cursor-pointer"
                >
                  <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
                  </svg>
                  Add Variant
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

                    <div class="grid grid-cols-1 sm:grid-cols-5 gap-3">
                      <!-- Color Name -->
                      <div class="sm:col-span-2">
                        <label class="block text-[11px] font-medium text-neutral-600 mb-1">Color Name</label>
                        <input
                          type="text"
                          formControlName="colorName"
                          placeholder="e.g. Jet Black"
                          class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                        />
                      </div>

                      <!-- Color Hex -->
                      <div>
                        <label class="block text-[11px] font-medium text-neutral-600 mb-1">Hex Color</label>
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

                      <!-- Size -->
                      <div>
                        <label class="block text-[11px] font-medium text-neutral-600 mb-1">Size</label>
                        <input
                          type="text"
                          formControlName="size"
                          placeholder="M"
                          class="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                        />
                      </div>

                      <!-- Stock Quantity -->
                      <div>
                        <label class="block text-[11px] font-medium text-neutral-600 mb-1">Stock</label>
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

                    <!-- SKU -->
                    <div class="flex items-center gap-2">
                      <label class="text-[11px] font-medium text-neutral-500">SKU:</label>
                      <input
                        type="text"
                        formControlName="sku"
                        placeholder="AUTO-GENERATED-SKU"
                        class="px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono text-neutral-700 bg-white flex-1 max-w-xs focus:outline-none focus:ring-1 focus:ring-neutral-900"
                      />
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>

          <!-- Right Column (1 Col): Media & Publishing -->
          <div class="space-y-6">
            <!-- Media Upload Card -->
            <div class="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs space-y-4">
              <h2 class="text-sm font-semibold text-neutral-900 uppercase tracking-wider">Product Imagery</h2>
              <p class="text-xs text-neutral-500">Upload primary visual assets (converted to WebP automatically).</p>

              <app-image-upload
                [currentImageUrl]="imageUrl()"
                (uploaded)="onImageUploaded($event)"
                (removed)="onImageRemoved()"
              />
            </div>

            <!-- Summary Card -->
            <div class="bg-neutral-50 border border-neutral-200 rounded-xl p-5 space-y-3 text-xs">
              <h3 class="font-semibold text-neutral-900 uppercase tracking-wider">Publishing Summary</h3>
              <div class="flex items-center justify-between text-neutral-600">
                <span>Total Variants:</span>
                <span class="font-semibold text-neutral-900 font-mono">{{ variantsArray.length }}</span>
              </div>
              <div class="flex items-center justify-between text-neutral-600">
                <span>Total Stock:</span>
                <span class="font-semibold text-neutral-900 font-mono">{{ totalStock() }} units</span>
              </div>
              <div class="flex items-center justify-between text-neutral-600">
                <span>Base Price:</span>
                <span class="font-semibold text-neutral-900 font-mono">\${{ form.get('basePrice')?.value || 0 }}</span>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  `,
})
export class ProductEditorPage {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CatalogApi);
  private readonly router = inject(Router);
  private readonly qc = injectQueryClient();

  // Route input parameter
  readonly id = input<string | undefined>();

  protected readonly isEditMode = computed(() => Boolean(this.id()));
  protected readonly imageUrl = signal<string | null>(null);

  protected readonly form: FormGroup = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    description: ['', [Validators.required]],
    basePrice: [0, [Validators.required, Validators.min(0)]],
    category: ['Tops', [Validators.required]],
    variants: this.fb.array([]),
  });

  get variantsArray(): FormArray {
    return this.form.get('variants') as FormArray;
  }

  // Load product if in edit mode
  protected readonly productQuery = injectQuery(() => ({
    queryKey: ['products', this.id()],
    queryFn: () => this.api.getById(this.id()!),
    enabled: Boolean(this.id()),
  }));

  // Create mutation
  protected readonly createMutation = injectMutation(() => ({
    mutationFn: (data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) =>
      this.api.create(data),
    onSuccess: () => {
      this.qc.invalidateQueries({ queryKey: ['products'] });
      this.router.navigate(['/products']);
    },
  }));

  // Update mutation
  protected readonly updateMutation = injectMutation(() => ({
    mutationFn: (data: Partial<Product>) =>
      this.api.update(this.id()!, data),
    onSuccess: () => {
      this.qc.invalidateQueries({ queryKey: ['products'] });
      this.router.navigate(['/products']);
    },
  }));

  protected readonly isSubmitting = computed(() => {
    return this.createMutation.isPending() || this.updateMutation.isPending();
  });

  protected readonly totalStock = computed(() => {
    // Computes total stock across all variant controls
    let sum = 0;
    for (const ctrl of this.variantsArray.controls) {
      sum += Number(ctrl.get('stockQuantity')?.value || 0);
    }
    return sum;
  });

  constructor() {
    // Populate form when product data is received in edit mode
    effect(() => {
      const prod = this.productQuery.data();
      if (prod) {
        this.form.patchValue({
          title: prod.title,
          description: prod.description,
          basePrice: prod.basePrice,
          category: prod.category,
        });

        if (prod.images && prod.images.length > 0) {
          this.imageUrl.set(prod.images[0]);
        }

        // Populate variants
        this.variantsArray.clear();
        for (const v of prod.variants) {
          this.variantsArray.push(this.createVariantGroup(v));
        }
      }
    });

    // Default initial variant for new product
    if (!this.id() && this.variantsArray.length === 0) {
      this.addVariant();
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
      })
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
      colorName: [v?.colorName || 'Jet Black', Validators.required],
      colorHex: [v?.colorHex || '#121212', Validators.required],
      size: [v?.size || 'M', Validators.required],
      sku: [v?.sku || '', Validators.required],
      stockQuantity: [v?.stockQuantity ?? 0, [Validators.required, Validators.min(0)]],
    });
  }

  onImageUploaded(url: string): void {
    this.imageUrl.set(url);
  }

  onImageRemoved(): void {
    this.imageUrl.set(null);
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid || this.isSubmitting()) return;

    const val = this.form.value;
    const images = this.imageUrl() ? [this.imageUrl()!] : [];

    const payload = {
      title: val.title,
      description: val.description,
      basePrice: Number(val.basePrice),
      category: val.category,
      images,
      variants: (val.variants || []).map((v: any) => ({
        ...v,
        stockQuantity: Math.max(0, Math.floor(Number(v.stockQuantity))),
      })),
    };

    try {
      if (this.isEditMode()) {
        await this.updateMutation.mutateAsync(payload);
      } else {
        await this.createMutation.mutateAsync(payload);
      }
    } catch {
      // Handled in query cache / toast
    }
  }
}
