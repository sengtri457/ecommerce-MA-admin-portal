import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { supabase } from '../../core/supabase.client';

export const MAX_IMAGE_SIZE_MB = 5;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];

@Component({
  selector: 'app-image-upload',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-3">
      <!-- Error Message Banner -->
      @if (errorMessage()) {
        <div class="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between text-xs text-red-700">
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
          >
            ✕
          </button>
        </div>
      }

      @if (previewUrl()) {
        <!-- Preview Display -->
        <div class="relative group rounded-xl border border-neutral-200 overflow-hidden bg-neutral-100 max-w-sm">
          <img
            [src]="previewUrl()"
            alt="Uploaded preview"
            class="w-full h-48 object-cover"
          />

          <div class="absolute inset-0 bg-neutral-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <label
              class="px-3 py-1.5 bg-white text-neutral-900 text-xs font-semibold rounded-lg hover:bg-neutral-100 cursor-pointer shadow-sm transition-colors"
            >
              Replace
              <input
                type="file"
                accept="image/*"
                class="hidden"
                (change)="onFileSelected($event)"
              />
            </label>
            <button
              type="button"
              (click)="removeImage()"
              class="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 cursor-pointer shadow-sm transition-colors"
            >
              Remove
            </button>
          </div>
        </div>
      } @else {
        <!-- Drag & Drop Zone -->
        <div
          (dragover)="onDragOver($event)"
          (dragleave)="onDragLeave($event)"
          (drop)="onDrop($event)"
          class="border-2 border-dashed rounded-xl p-8 text-center transition-colors max-w-md"
          [class.border-neutral-900]="isDragging()"
          [class.bg-neutral-100]="isDragging()"
          [class.border-neutral-300]="!isDragging()"
          [class.hover:border-neutral-400]="!isDragging()"
        >
          @if (uploading()) {
            <div class="flex flex-col items-center justify-center space-y-3 py-4">
              <div class="w-8 h-8 border-3 border-neutral-300 border-t-neutral-900 rounded-full animate-spin"></div>
              <p class="text-xs font-medium text-neutral-600">Converting to WebP & Uploading...</p>
            </div>
          } @else {
            <div class="flex flex-col items-center justify-center">
              <div class="w-10 h-10 rounded-full bg-neutral-100 text-neutral-500 flex items-center justify-center mb-3">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>

              <div class="text-sm font-medium text-neutral-900">
                <label class="text-neutral-900 underline font-semibold hover:text-neutral-700 cursor-pointer">
                  Click to upload
                  <input
                    type="file"
                    accept="image/*"
                    class="hidden"
                    (change)="onFileSelected($event)"
                  />
                </label>
                <span class="text-neutral-500 font-normal"> or drag and drop</span>
              </div>
              <p class="text-xs text-neutral-400 mt-1">PNG, JPG, WebP up to {{ maxSizeMb() }}MB</p>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ImageUploadComponent {
  readonly currentImageUrl = input<string | null>(null);
  readonly bucket = input<string>('product-images');
  readonly maxSizeMb = input<number>(MAX_IMAGE_SIZE_MB);

  readonly uploaded = output<string>();
  readonly removed = output<void>();
  readonly error = output<string>();

  protected readonly isDragging = signal(false);
  protected readonly uploading = signal(false);
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.previewUrl.set(this.currentImageUrl());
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
      void this.processFile(files[0]);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      void this.processFile(input.files[0]);
      input.value = '';
    }
  }

  async processFile(file: File): Promise<void> {
    this.errorMessage.set(null);

    // 1. Validate MIME type
    if (!file.type.startsWith('image/')) {
      const msg = `Invalid file type "${file.type || 'unknown'}". Only image files are allowed.`;
      this.errorMessage.set(msg);
      this.error.emit(msg);
      return;
    }

    // 2. Validate File Size
    const maxSizeBytes = this.maxSizeMb() * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      const msg = `File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the ${this.maxSizeMb()}MB limit.`;
      this.errorMessage.set(msg);
      this.error.emit(msg);
      return;
    }

    this.uploading.set(true);

    try {
      // 3. Convert to WebP blob
      const webpBlob = await this.convertToWebP(file);

      // 4. Upload to Supabase Storage
      const filename = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.webp`;
      const path = `uploads/${filename}`;

      const { data, error: uploadErr } = await supabase.storage
        .from(this.bucket())
        .upload(path, webpBlob, {
          contentType: 'image/webp',
          upsert: true,
        });

      if (uploadErr) {
        throw new Error(uploadErr.message);
      }

      // 5. Get Public URL
      const { data: publicUrlData } = supabase.storage
        .from(this.bucket())
        .getPublicUrl(data.path);

      this.previewUrl.set(publicUrlData.publicUrl);
      this.uploaded.emit(publicUrlData.publicUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to upload image.';
      this.errorMessage.set(msg);
      this.error.emit(msg);
    } finally {
      this.uploading.set(false);
    }
  }

  removeImage(): void {
    this.previewUrl.set(null);
    this.errorMessage.set(null);
    this.removed.emit();
  }

  private convertToWebP(file: File): Promise<Blob> {
    return new Promise((resolve) => {
      if (file.type === 'image/svg+xml') {
        resolve(file);
        return;
      }

      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (blob) => {
            resolve(blob ?? file);
          },
          'image/webp',
          0.85
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };

      img.src = objectUrl;
    });
  }
}
