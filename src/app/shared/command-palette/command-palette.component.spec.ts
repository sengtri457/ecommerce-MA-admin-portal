import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CommandPaletteComponent } from './command-palette.component';
import { CommandPaletteService } from './command-palette.service';

describe('CommandPaletteComponent', () => {
  let fixture: ComponentFixture<CommandPaletteComponent>;
  let component: CommandPaletteComponent;
  let service: CommandPaletteService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CommandPaletteComponent],
      providers: [provideRouter([]), CommandPaletteService],
    });

    fixture = TestBed.createComponent(CommandPaletteComponent);
    component = fixture.componentInstance;
    service = TestBed.inject(CommandPaletteService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockImplementation(() => Promise.resolve(true));
    fixture.detectChanges();
  });

  it('filters commands when query changes', () => {
    service.open();
    component.onQueryChange('orders');
    fixture.detectChanges();

    const filtered = component.filteredItems();
    expect(filtered.some((f) => f.label.toLowerCase().includes('orders'))).toBe(true);
  });

  it('navigates when an item is executed', () => {
    service.open();
    const item = component.filteredItems()[0];
    component.executeItem(item);

    expect(service.isOpen()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith(item.path);
  });

  it('toggles with Meta+K keyboard event', () => {
    expect(service.isOpen()).toBe(false);
    component.onGlobalKeyDown(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
    expect(service.isOpen()).toBe(true);

    component.onGlobalKeyDown(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(service.isOpen()).toBe(false);
  });
});
