import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { describe, it, expect, beforeEach } from 'vitest';
import { StatCardComponent } from './stat-card.component';

@Component({
  standalone: true,
  imports: [StatCardComponent],
  template: `
    <app-stat-card
      [title]="title()"
      [value]="value()"
      [trendPercent]="trendPercent()"
      [trendLabel]="trendLabel()"
      [subtext]="subtext()"
      [loading]="loading()"
      [icon]="icon()"
    />
  `,
})
class TestHostComponent {
  title = signal('Total Revenue');
  value = signal('$12,540.50');
  trendPercent = signal<number | null>(14.8);
  trendLabel = signal('vs last month');
  subtext = signal('');
  loading = signal(false);
  icon = signal('currency');
}

describe('StatCardComponent', () => {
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

  it('renders title and formatted value', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Total Revenue');
    expect(el.textContent).toContain('$12,540.50');
  });

  it('renders positive trend with + and emerald styling', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('+14.8%');
    expect(el.textContent).toContain('vs last month');
    const trendSpan = el.querySelector('.text-emerald-600');
    expect(trendSpan).toBeTruthy();
  });

  it('renders negative trend with rose styling', () => {
    host.trendPercent.set(-4.5);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('-4.5%');
    const trendSpan = el.querySelector('.text-rose-600');
    expect(trendSpan).toBeTruthy();
  });

  it('shows loading pulse skeleton when loading is true', () => {
    host.loading.set(true);
    fixture.detectChanges();

    const skeleton = fixture.nativeElement.querySelector('.animate-pulse');
    expect(skeleton).toBeTruthy();
    expect(fixture.nativeElement.textContent).not.toContain('$12,540.50');
  });

  it('renders subtext when trendPercent is null', () => {
    host.trendPercent.set(null);
    host.subtext.set('All fleet units active');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('All fleet units active');
  });
});
