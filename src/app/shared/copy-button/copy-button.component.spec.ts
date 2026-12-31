import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CopyButtonComponent } from './copy-button.component';
import { ToastService } from '../toast/toast.service';

describe('CopyButtonComponent', () => {
  let fixture: ComponentFixture<CopyButtonComponent>;
  let component: CopyButtonComponent;
  let toast: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CopyButtonComponent],
    });

    fixture = TestBed.createComponent(CopyButtonComponent);
    component = fixture.componentInstance;
    toast = TestBed.inject(ToastService);

    // Mock clipboard API
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    fixture.componentRef.setInput('text', 'ORD-2026-9012');
    fixture.componentRef.setInput('label', 'Order Number');
    fixture.detectChanges();
  });

  it('renders text input', () => {
    expect(fixture.nativeElement.textContent).toContain('ORD-2026-9012');
  });

  it('copies text to clipboard and shows feedback', async () => {
    vi.spyOn(toast, 'info');
    const btn = fixture.nativeElement.querySelector('button');
    btn.click();
    fixture.detectChanges();

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('ORD-2026-9012');
    expect(toast.info).toHaveBeenCalledWith('Order Number copied to clipboard.');
  });

  it('hides duplicate text when iconOnly is true while still copying full text', () => {
    fixture.componentRef.setInput('iconOnly', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent.trim()).toBe('');
    const btn = fixture.nativeElement.querySelector('button');
    btn.click();
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('ORD-2026-9012');
  });
});
