import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Component, signal } from '@angular/core';
import { ImageUploadComponent } from './image-upload.component';
import { ProductImage } from '../../models/product';

@Component({
  standalone: true,
  imports: [ImageUploadComponent],
  template: `
    <app-image-upload
      [existingImages]="existingImages()"
      [maxSizeMb]="maxSizeMb()"
      [maxFiles]="maxFiles()"
      (filesChange)="onFilesChange($event)"
      (removeExisting)="onRemoveExisting($event)"
      (error)="onError($event)"
    />
  `,
})
class TestHostComponent {
  existingImages = signal<ProductImage[]>([]);
  maxSizeMb = signal(5);
  maxFiles = signal(8);
  stagedFiles: File[] = [];
  removedExistingIds: string[] = [];
  lastError: string | null = null;

  onFilesChange(files: File[]): void {
    this.stagedFiles = files;
  }

  onRemoveExisting(id: string): void {
    this.removedExistingIds.push(id);
  }

  onError(err: string): void {
    this.lastError = err;
  }
}

describe('ImageUploadComponent', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let createObjectURLSpy: ReturnType<typeof vi.spyOn>;
  let revokeObjectURLSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    let urlCounter = 0;
    createObjectURLSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:http://localhost/mock-${++urlCounter}`);
    revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    createObjectURLSpy.mockRestore();
    revokeObjectURLSpy.mockRestore();
  });

  it('rejects unsupported MIME types (PDF, GIF, SVG) and emits error', () => {
    const component = fixture.debugElement.children[0].componentInstance as ImageUploadComponent;

    const fakePdf = new File(['%PDF-1.4'], 'document.pdf', { type: 'application/pdf' });
    component.processFiles([fakePdf]);
    fixture.detectChanges();
    expect(host.lastError).toContain('Only JPEG, PNG, and WebP images are allowed');
    expect(host.stagedFiles.length).toBe(0);

    const fakeGif = new File(['GIF89a'], 'anim.gif', { type: 'image/gif' });
    component.processFiles([fakeGif]);
    fixture.detectChanges();
    expect(host.lastError).toContain('Only JPEG, PNG, and WebP images are allowed');

    const fakeSvg = new File(['<svg/>'], 'icon.svg', { type: 'image/svg+xml' });
    component.processFiles([fakeSvg]);
    fixture.detectChanges();
    expect(host.lastError).toContain('Only JPEG, PNG, and WebP images are allowed');
  });

  it('rejects empty 0-byte files', () => {
    const component = fixture.debugElement.children[0].componentInstance as ImageUploadComponent;
    const emptyJpg = new File([], 'empty.jpg', { type: 'image/jpeg' });

    component.processFiles([emptyJpg]);
    fixture.detectChanges();

    expect(host.lastError).toContain('is empty');
    expect(host.stagedFiles.length).toBe(0);
  });

  it('rejects image files exceeding the 5MB size limit', () => {
    const component = fixture.debugElement.children[0].componentInstance as ImageUploadComponent;

    const largeContent = new Uint8Array(6 * 1024 * 1024);
    const oversizedFile = new File([largeContent], 'huge-image.png', { type: 'image/png' });

    component.processFiles([oversizedFile]);
    fixture.detectChanges();

    expect(host.lastError).toContain('exceeds the 5MB limit');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('exceeds the 5MB limit');
    expect(host.stagedFiles.length).toBe(0);
  });

  it('stages valid JPEG/PNG/WebP files, emits File[], and revokes object URLs on remove and destroy', () => {
    const component = fixture.debugElement.children[0].componentInstance as ImageUploadComponent;

    const jpeg = new File([new Uint8Array([0xff, 0xd8])], 'a.jpg', { type: 'image/jpeg' });
    const webp = new File([new Uint8Array([0x52, 0x49])], 'b.webp', { type: 'image/webp' });

    component.processFiles([jpeg, webp]);
    fixture.detectChanges();

    expect(host.stagedFiles).toEqual([jpeg, webp]);
    expect(createObjectURLSpy).toHaveBeenCalledTimes(2);

    const imgs = fixture.nativeElement.querySelectorAll('img');
    expect(imgs.length).toBe(2);

    // Remove first staged file
    const firstRemoveBtn = fixture.nativeElement.querySelector(
      '[data-testid^="remove-staged-image-"]',
    ) as HTMLButtonElement;
    firstRemoveBtn.click();
    fixture.detectChanges();

    expect(host.stagedFiles).toEqual([webp]);
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);

    // Destroy component -> revokes remaining preview URL
    fixture.destroy();
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(2);
  });

  it('enforces maxFiles across existingImages and staged files', () => {
    host.maxFiles.set(2);
    host.existingImages.set([
      { id: 'img-1', imageUrl: 'https://example.com/1.jpg', displayOrder: 0 },
    ]);
    fixture.detectChanges();

    const component = fixture.debugElement.children[0].componentInstance as ImageUploadComponent;
    const f1 = new File([new Uint8Array([1])], '1.png', { type: 'image/png' });
    const f2 = new File([new Uint8Array([2])], '2.png', { type: 'image/png' });

    component.processFiles([f1, f2]);
    fixture.detectChanges();

    expect(host.stagedFiles).toEqual([f1]);
    expect(host.lastError).toContain('Maximum of 2 images allowed');
  });

  it('renders existingImages and emits removeExisting(id) on click', () => {
    host.existingImages.set([
      { id: 'img-42', imageUrl: 'https://example.com/product-photo.jpg', displayOrder: 0 },
    ]);
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.src).toBe('https://example.com/product-photo.jpg');

    const removeBtn = fixture.nativeElement.querySelector(
      '[data-testid="remove-existing-image-img-42"]',
    ) as HTMLButtonElement;
    removeBtn.click();
    fixture.detectChanges();

    expect(host.removedExistingIds).toEqual(['img-42']);
  });
});
