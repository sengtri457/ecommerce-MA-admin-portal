import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { CommandPaletteService } from '../shared/command-palette/command-palette.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="h-20 bg-white border-b border-neutral-200/70 px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-20">
      <!-- Left side: Mobile Toggle & Global Search Bar (Command Palette Trigger) -->
      <div class="flex items-center gap-2 sm:gap-4 flex-1 min-w-0 mr-2 sm:mr-4">
        <button
          type="button"
          (click)="toggleSidebar.emit()"
          class="lg:hidden p-2 rounded-xl text-neutral-600 hover:bg-neutral-100 cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <!-- Global Search Button (Opens ⌘K Palette) -->
        <button
          type="button"
          (click)="commandPalette.open()"
          class="relative w-full max-w-[384px] min-w-0 text-left py-2 pl-10 pr-14 text-xs bg-neutral-50/90 hover:bg-neutral-100/80 text-neutral-500 border border-neutral-200/80 rounded-xl shadow-2xs hover:border-neutral-300 transition-all cursor-pointer flex items-center justify-between"
          aria-label="Open Command Palette"
        >
          <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <span class="truncate">Search orders, products, refunds, or customers...</span>
          <div class="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
            <kbd class="px-1.5 py-0.5 text-[10px] font-semibold text-neutral-400 bg-white border border-neutral-200 rounded shadow-2xs">⌘K</kbd>
          </div>
        </button>
      </div>

      <!-- Right side: Primary Action & Sign Out -->
      <div class="flex items-center gap-2 sm:gap-3 shrink-0">
        <!-- Primary Action: + ADD PRODUCT -->
        <a
          routerLink="/products/new"
          class="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#0E0E12] hover:bg-neutral-800 rounded-xl shadow-xs transition-all cursor-pointer"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span class="tracking-wide uppercase text-[11px] whitespace-nowrap hidden sm:inline">Add Product</span>
        </a>

        <!-- Sign Out Button -->
        <button
          type="button"
          (click)="signOut()"
          title="Sign Out"
          class="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer"
          aria-label="Sign out"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
        </button>
      </div>
    </header>
  `,
})
export class HeaderComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly commandPalette = inject(CommandPaletteService);

  readonly toggleSidebar = output<void>();

  async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigate(['/login']);
  }
}
