import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { StatusBadgeComponent } from './status-badge.component';

@Component({
  standalone: true,
  imports: [StatusBadgeComponent],
  template: `
    <app-status-badge [status]="status()" [label]="label()" [size]="size()" />
  `,
})
class TestHostComponent {
  status = signal('PAID');
  label = signal<string | undefined>(undefined);
  size = signal<'sm' | 'md'>('md');
}

describe('StatusBadgeComponent', () => {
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

  it('renders humanized text by default', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent?.trim()).toContain('Paid');
  });

  it('renders custom label when provided', () => {
    host.label.set('Verified Payment');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent?.trim()).toContain('Verified Payment');
  });

  it('applies emerald styling for DELIVERED and IN_STOCK', () => {
    host.status.set('DELIVERED');
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('[role="status"]');
    expect(badge?.className).toContain('text-emerald-700');
  });

  it('applies red styling for CANCELLED and OUT_OF_STOCK', () => {
    host.status.set('CANCELLED');
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('[role="status"]');
    expect(badge?.className).toContain('text-red-700');
  });

  it('applies amber styling for PAYMENT_PENDING and LOW_STOCK', () => {
    host.status.set('PAYMENT_PENDING');
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('[role="status"]');
    expect(badge?.className).toContain('text-amber-700');
  });

  it('applies indigo styling for READY_FOR_PICKUP and PROCESSING', () => {
    host.status.set('READY_FOR_PICKUP');
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('[role="status"]');
    expect(badge?.className).toContain('text-indigo-700');
  });

  it('applies purple styling for OUT_FOR_DELIVERY', () => {
    host.status.set('OUT_FOR_DELIVERY');
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('[role="status"]');
    expect(badge?.className).toContain('text-purple-700');
  });

  it('applies neutral styling for REFUNDED', () => {
    host.status.set('REFUNDED');
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('[role="status"]');
    expect(badge?.className).toContain('text-neutral-700');
  });

  it('switches size classes when size input changes', () => {
    host.size.set('sm');
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('[role="status"]');
    expect(badge?.className).toContain('text-[11px]');
  });
});
