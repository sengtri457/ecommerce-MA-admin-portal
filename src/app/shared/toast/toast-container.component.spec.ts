import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ToastContainerComponent } from './toast-container.component';
import { ToastService } from './toast.service';

describe('ToastContainerComponent', () => {
  let fixture: ComponentFixture<ToastContainerComponent>;
  let component: ToastContainerComponent;
  let service: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ToastContainerComponent],
    });

    fixture = TestBed.createComponent(ToastContainerComponent);
    component = fixture.componentInstance;
    service = TestBed.inject(ToastService);
    service.clear();
    fixture.detectChanges();
  });

  it('renders active toasts with dismissal button', () => {
    service.success('Operation succeeded');
    fixture.detectChanges();

    const toastEl = fixture.nativeElement.querySelector('[role="status"]');
    expect(toastEl.textContent).toContain('Operation succeeded');

    const dismissBtn: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Dismiss toast"]');
    dismissBtn.click();
    fixture.detectChanges();

    expect(service.toasts().length).toBe(0);
  });
});
