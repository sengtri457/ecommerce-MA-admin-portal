import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { AuthService } from '../core/auth/auth.service';
import { UserProfile } from '../models/user';
import { AdminSidebarComponent } from './admin-sidebar.component';

describe('AdminSidebarComponent', () => {
  let fixture: ComponentFixture<AdminSidebarComponent>;
  let profileSignal = signal<UserProfile | null>(null);

  beforeEach(() => {
    profileSignal = signal<UserProfile | null>({
      id: 'admin-uuid-1',
      email: 'dara.chan@ma-atelier.com',
      fullName: 'Dara Chan',
      phoneNumber: null,
      avatarUrl: null,
      tier: 'Admin',
      role: 'ROLE_ADMIN',
      active: true,
      ordersCount: 0,
      wishlistCount: 0,
      addressesCount: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });

    TestBed.configureTestingModule({
      imports: [AdminSidebarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            profile: profileSignal.asReadonly(),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(AdminSidebarComponent);
    fixture.detectChanges();
  });

  it('renders brand header, navigation items, and authenticated backend user profile without hardcoded badges or disabled features', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('MA ATELIER');
    expect(el.textContent).toContain('Dashboard');
    expect(el.textContent).toContain('Orders Pipeline');
    expect(el.textContent).toContain('Payments Ledger');
    expect(el.textContent).toContain('Refunds Queue');
    expect(el.textContent).toContain('Storefront Banners');
    expect(el.textContent).toContain('Products Matrix');
    expect(el.textContent).not.toContain('Bun Sengtri');
    expect(el.textContent).not.toContain('Dispatch Map');
    expect(el.textContent).not.toContain('Couriers Fleet');
    expect(el.textContent).not.toContain('Stock Alert');
    expect(el.textContent).not.toContain('14 Active');
    expect(el.querySelector('[data-testid="sidebar-user-name"]')?.textContent?.trim()).toBe('Dara Chan');
    expect(el.querySelector('[data-testid="sidebar-user-initials"]')?.textContent?.trim()).toBe('DC');
    expect(el.querySelector('[data-testid="sidebar-user-role"]')?.textContent?.trim()).toContain('Store Admin');
  });

  it('falls back to profile email when fullName is null', () => {
    profileSignal.set({
      ...profileSignal()!,
      fullName: null,
      email: 'ops@ma-atelier.com',
    });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="sidebar-user-name"]')?.textContent?.trim()).toBe(
      'ops@ma-atelier.com',
    );
  });

  it('handles collapsed state gracefully', () => {
    fixture.componentRef.setInput('isCollapsed', true);
    fixture.detectChanges();

    const aside = fixture.nativeElement.querySelector('aside');
    expect(aside.classList.contains('w-20')).toBe(true);
  });
});
