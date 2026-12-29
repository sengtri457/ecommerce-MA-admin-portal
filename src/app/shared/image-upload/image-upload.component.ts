import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ProductImage } from '../../models/product';

export const MAX_IMAGE_SIZE_MB = 5;
export const MAX_PRODUCT_IMAGES = 8;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface StagedImagePreview {
  readonly id: string;
  readonly file: File;
  readonly previewUrl: string;
}

@Component({
  selector: 'app-image-upload',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-3">
      <!-- Error Message Banner -->
      @if (errorMessage()) {
        <div
          class="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between text-xs text-red-700"
          data-testid="image-upload-error"
        >
          <div class="flex items-center gap-2">
            <svg class="w-4 h-4 shrink-0 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{{ errorMessage() }}</span>
          </div>
          <button
            type="button"
            (click)="errorMessage.set(null)"
            class="text-red-500 hover:text-red-700 font-bold ml-2 cursor-pointer"
            aria-label="Dismiss image error"
          >
            ✕
          </button>
        </div>
      }

      <!-- Existing & Staged Image Previews -->
      @if (existingImages().length > 0 || stagedImages().length > 0) {
        <div class="grid grid-cols-2 gap-2.5" data-testid="image-preview-grid">
          @for (img of existingImages(); track img.id) {
            <div class="relative group rounded-xl border border-neutral-200 overflow-hidden bg-neutral-100 aspect-square">
              <img
                [src]="img.imageUrl"
                alt="Existing product image"
                class="w-full h-full object-cover"
              />
              <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[10px] font-semibold bg-black/60 text-white rounded">
                Saved
              </span>
              <button
                type="button"
                (click)="onRemoveExisting(img.id)"
                class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-600 text-white text-xs font-bold opacity-90 hover:opacity-100 cursor-pointer flex items-center justify-center shadow-xs"
                [attr.data-testid]="'remove-existing-image-' + img.id"
                aria-label="Remove existing image"
              >
                ✕
              </button>
            </div>
          }

          @for (item of stagedImages(); track item.id) {
            <div class="relative group rounded-xl border border-emerald-300 overflow-hidden bg-neutral-100 aspect-square">
              <img
                [src]="item.previewUrl"
                [alt]="item.file.name"
                class="w-full h-full object-cover"
              />
              <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-600/90 text-white rounded">
                New
              </span>
              <button
                type="button"
                (click)="removeStagedFile(item.id)"
                class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-600 text-white text-xs font-bold opacity-90 hover:opacity-100 cursor-pointer flex items-center justify-center shadow-xs"
                [attr.data-testid]="'remove-staged-image-' + item.id"
                aria-label="Remove staged image"
              >
                ✕
              </button>
            </div>
          }
        </div>
      }

      <!-- Drag & Drop Zone -->
      @if (remainingSlots() > 0) {
        <div
          (dragover)="onDragOver($event)"
          (dragleave)="onDragLeave($event)"
          (drop)="onDrop($event)"
          class="border-2 border-dashed rounded-xl p-6 text-center transition-colors"
          [class.border-neutral-900]="isDragging()"
          [class.bg-neutral-100]="isDragging()"
          [class.border-neutral-300]="!isDragging()"
          [class.hover:border-neutral-400]="!isDragging()"
        >
          <div class="flex flex-col items-center justify-center">
            <div class="w-9 h-9 rounded-full bg-neutral-100 text-neutral-500 flex items-center justify-center mb-2.5">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>

            <div class="text-xs font-medium text-neutral-900">
              <label class="text-neutral-900 underline font-semibold hover:text-neutral-700 cursor-pointer">
                Click to select images
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  class="hidden"
                  (change)="onFileSelected($event)"
                />
              </label>
              <span class="text-neutral-500 font-normal"> or drag and drop</span>
            </div>
            <p class="text-[11px] text-neutral-400 mt-1">
              JPEG, PNG, WebP up to {{ maxSizeMb() }}MB each &bull; {{ remainingSlots() }} of {{ maxFiles() }} slots left
            </p>
          </div>
        </div>
      } @else {
        <p class="text-xs text-neutral-500 text-center py-2 bg-neutral-50 rounded-lg border border-neutral-200">
          Maximum of {{ maxFiles() }} product images reached. Remove an image to add another.
        </p>
      }
    </div>
  `,
})
export class ImageUploadComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly existingImages = input<readonly ProductImage[]>([]);
  readonly maxSizeMb = input<number>(MAX_IMAGE_SIZE_MB);
  readonly maxFiles = input<number>(MAX_PRODUCT_IMAGES);

  readonly filesChange = output<File[]>();
  readonly removeExisting = output<string>();
  readonly error = output<string>();

  protected readonly isDragging = signal(false);
  protected readonly stagedImages = signal<StagedImagePreview[]>([]);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly remainingSlots = computed(() => {
    const used = this.existingImages().length + this.stagedImages().length;
    return Math.max(0, this.maxFiles() - used);
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      for (const item of this.stagedImages()) {
        this.revokeUrl(item.previewUrl);
      }
    });
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.processFiles(Array.from(files));
    }
  }

  onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    if (inputEl.files && inputEl.files.length > 0) {
      this.processFiles(Array.from(inputEl.files));
      inputEl.value = '';
    }
  }

  processFiles(files: readonly File[]): void {
    this.errorMessage.set(null);

    const maxSizeBytes = this.maxSizeMb() * 1024 * 1024;
    const accepted: StagedImagePreview[] = [];
    let available = this.remainingSlots();

    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
        const msg = `Unsupported file type "${file.type || 'unknown'}". Only JPEG, PNG, and WebP images are allowed.`;
        this.errorMessage.set(msg);
        this.error.emit(msg);
        continue;
      }

      if (file.size <= 0) {
        const msg = `File "${file.name}" is empty.`;
        this.errorMessage.set(msg);
        this.error.emit(msg);
        continue;
      }

      if (file.size > maxSizeBytes) {
        const msg = `File "${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the ${this.maxSizeMb()}MB limit.`;
        this.errorMessage.set(msg);
        this.error.emit(msg);
        continue;
      }

      if (available <= 0) {
        const msg = `Maximum of ${this.maxFiles()} images allowed per product.`;
        this.errorMessage.set(msg);
        this.error.emit(msg);
        break;
      }

      const previewUrl =
        typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(file)
          : '';

      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl,
      });
      available--;
    }

    if (accepted.length > 0) {
      const next = [...this.stagedImages(), ...accepted];
      this.stagedImages.set(next);
      this.filesChange.emit(next.map((item) => item.file));
    }
  }

  removeStagedFile(id: string): void {
    const current = this.stagedImages();
    const target = current.find((item) => item.id === id);
    if (target) {
      this.revokeUrl(target.previewUrl);
    }

    const next = current.filter((item) => item.id !== id);
    this.stagedImages.set(next);
    this.errorMessage.set(null);
    this.filesChange.emit(next.map((item) => item.file));
  }

  onRemoveExisting(imageId: string): void {
    this.errorMessage.set(null);
    this.removeExisting.emit(imageId);
  }

  clearStagedFiles(): void {
    for (const item of this.stagedImages()) {
      this.revokeUrl(item.previewUrl);
    }
    this.stagedImages.set([]);
    this.errorMessage.set(null);
    this.filesChange.emit([]);
  }

  private revokeUrl(url: string): void {
    if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  }
}
