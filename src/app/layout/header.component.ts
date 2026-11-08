import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { CommandPaletteService } from '../shared/command-palette/command-palette.service';
import { ToastService } from '../shared/toast/toast.service';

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
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <span class="truncate">Search orders, SKU, courier or customers...</span>
          <div class="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
            <kbd class="px-1.5 py-0.5 text-[10px] font-semibold text-neutral-400 bg-white border border-neutral-200 rounded shadow-2xs">⌘K</kbd>
          </div>
        </button>
      </div>

      <!-- Right side: Realtime status, Hub location, Notification & Actions -->
      <div class="flex items-center gap-2 sm:gap-3.5 shrink-0">
        <!-- Supabase Realtime Pill -->
        <div class="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FDF2F0] border border-[#FADAD6] text-[11px] font-medium text-[#944434]">
          <span class="relative flex h-2 w-2">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E05238] opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2 w-2 bg-[#E05238]"></span>
          </span>
          <span class="whitespace-nowrap">Supabase Realtime: Connected</span>
        </div>

        <!-- Store Hub Location Pill -->
        <div class="hidden xl:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-neutral-100/80 border border-neutral-200/80 text-[11px] font-medium text-neutral-700">
          <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
          <span class="whitespace-nowrap">Phnom Penh Flagship Hub</span>
        </div>

        <!-- Notification Bell with Active Feedback -->
        <button
          type="button"
          (click)="onNotificationClick()"
          class="relative p-2 rounded-xl text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
          aria-label="View notifications"
          title="Fulfillment Notifications"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span class="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white"></span>
        </button>

        <!-- Primary Action: + ADD PRODUCT -->
        <a
          routerLink="/products/new"
          class="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#0E0E12] hover:bg-neutral-800 rounded-xl shadow-xs transition-all cursor-pointer"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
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
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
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
  private readonly toast = inject(ToastService);

  readonly toggleSidebar = output<void>();

  onNotificationClick(): void {
    this.toast.info('All store fulfillment events & courier shifts are currently in sync.');
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigate(['/login']);
  }
}
