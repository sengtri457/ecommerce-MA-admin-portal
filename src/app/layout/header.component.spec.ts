import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HeaderComponent } from './header.component';
import { AuthService } from '../core/auth/auth.service';
import { CommandPaletteService } from '../shared/command-palette/command-palette.service';

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let component: HeaderComponent;
  let commandPalette: CommandPaletteService;
  let authSignOut: ReturnType<typeof vi.fn>;
  let router: Router;

  beforeEach(() => {
    authSignOut = vi.fn().mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { signOut: authSignOut },
        },
      ],
    });

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    commandPalette = TestBed.inject(CommandPaletteService);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('opens command palette when search bar is clicked and omits misleading realtime/notification chrome', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).not.toContain('Supabase Realtime: Connected');
    expect(el.querySelector('button[aria-label="View notifications"]')).toBeNull();

    expect(commandPalette.isOpen()).toBe(false);
    const searchBtn: HTMLButtonElement = el.querySelector(
      'button[aria-label="Open Command Palette"]',
    )!;
    searchBtn.click();
    expect(commandPalette.isOpen()).toBe(true);
  });

  it('signs out and navigates to /login', async () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await component.signOut();
    expect(authSignOut).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
