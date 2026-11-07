import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Component, signal } from '@angular/core';
import { ImageUploadComponent } from './image-upload.component';

@Component({
  standalone: true,
  imports: [ImageUploadComponent],
  template: `
    <app-image-upload
      [currentImageUrl]="url()"
      [maxSizeMb]="maxSizeMb()"
      (uploaded)="onUploaded($event)"
      (removed)="onRemoved()"
      (error)="onError($event)"
    />
  `,
})
class TestHostComponent {
  url = signal<string | null>(null);
  maxSizeMb = signal(5);
  uploadedUrl: string | null = null;
  removedFired = false;
  lastError: string | null = null;

  onUploaded(url: string): void {
    this.uploadedUrl = url;
  }

  onRemoved(): void {
    this.removedFired = true;
  }

  onError(err: string): void {
    this.lastError = err;
  }
}

describe('ImageUploadComponent', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('rejects non-image files and displays error message', async () => {
    const component = fixture.debugElement.children[0].componentInstance as ImageUploadComponent;

    const fakePdf = new File(['%PDF-1.4'], 'document.pdf', { type: 'application/pdf' });
    await component.processFile(fakePdf);
    fixture.detectChanges();

    expect(host.lastError).toContain('Only image files are allowed');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Only image files are allowed');
  });

  it('rejects image files exceeding the 5MB size limit', async () => {
    const component = fixture.debugElement.children[0].componentInstance as ImageUploadComponent;

    // Create a 6MB dummy file
    const largeContent = new Uint8Array(6 * 1024 * 1024);
    const oversizedFile = new File([largeContent], 'huge-image.png', { type: 'image/png' });

    await component.processFile(oversizedFile);
    fixture.detectChanges();

    expect(host.lastError).toContain('exceeds the 5MB limit');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('exceeds the 5MB limit');
  });

  it('displays existing image preview when currentImageUrl is provided', () => {
    host.url.set('https://example.com/product-photo.jpg');
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.src).toBe('https://example.com/product-photo.jpg');
  });

  it('emits removed event and clears preview when remove button is clicked', () => {
    host.url.set('https://example.com/photo.jpg');
    fixture.detectChanges();

    const removeBtn = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    removeBtn.click();
    fixture.detectChanges();

    expect(host.removedFired).toBe(true);
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });
});
