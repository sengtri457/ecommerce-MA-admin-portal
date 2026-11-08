import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HeaderComponent } from './header.component';
import { AuthService } from '../core/auth/auth.service';
import { CommandPaletteService } from '../shared/command-palette/command-palette.service';
import { ToastService } from '../shared/toast/toast.service';

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let component: HeaderComponent;
  let commandPalette: CommandPaletteService;
  let toast: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { signOut: vi.fn().mockResolvedValue(undefined) },
        },
      ],
    });

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    commandPalette = TestBed.inject(CommandPaletteService);
    toast = TestBed.inject(ToastService);
    fixture.detectChanges();
  });

  it('opens command palette when search bar is clicked', () => {
    expect(commandPalette.isOpen()).toBe(false);
    const searchBtn: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Open Command Palette"]');
    searchBtn.click();
    expect(commandPalette.isOpen()).toBe(true);
  });

  it('triggers info toast on notification bell click', () => {
    vi.spyOn(toast, 'info');
    component.onNotificationClick();
    expect(toast.info).toHaveBeenCalled();
  });
});
