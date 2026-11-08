import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminShellComponent } from './admin-shell.component';
import { AuthService } from '../core/auth/auth.service';

describe('AdminShellComponent', () => {
  let fixture: ComponentFixture<AdminShellComponent>;
  let component: AdminShellComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminShellComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { signOut: vi.fn().mockResolvedValue(undefined) },
        },
      ],
    });

    fixture = TestBed.createComponent(AdminShellComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders sidebar, header, command palette and toast container', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('app-admin-sidebar')).toBeTruthy();
    expect(el.querySelector('app-header')).toBeTruthy();
    expect(el.querySelector('app-command-palette')).toBeTruthy();
    expect(el.querySelector('app-toast-container')).toBeTruthy();
  });
});
