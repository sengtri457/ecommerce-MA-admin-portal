import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { AdminSidebarComponent } from './admin-sidebar.component';

describe('AdminSidebarComponent', () => {
  let fixture: ComponentFixture<AdminSidebarComponent>;
  let component: AdminSidebarComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminSidebarComponent],
      providers: [provideRouter([])],
    });

    fixture = TestBed.createComponent(AdminSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders brand header and navigation items', () => {
    const el = fixture.nativeElement;
    expect(el.textContent).toContain('MA ATELIER');
    expect(el.textContent).toContain('Dashboard');
    expect(el.textContent).toContain('Orders Pipeline');
    expect(el.textContent).toContain('Products Matrix');
  });

  it('handles collapsed state gracefully', () => {
    fixture.componentRef.setInput('isCollapsed', true);
    fixture.detectChanges();

    const aside = fixture.nativeElement.querySelector('aside');
    expect(aside.classList.contains('w-20')).toBe(true);
  });
});
