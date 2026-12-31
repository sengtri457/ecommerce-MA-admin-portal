import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FEATURE_FLAGS, FeatureFlags } from '../../core/config/feature-flags';
import { CommandPaletteService } from './command-palette.service';

export interface CommandItem {
  id: string;
  category: 'Navigation' | 'Quick Action' | 'Settings';
  label: string;
  description?: string;
  shortcut?: string;
  path?: string;
  action?: () => void;
  icon: string;
  featureFlag?: keyof FeatureFlags;
}

@Component({
  selector: 'app-command-palette',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (paletteService.isOpen()) {
      <div
        class="fixed inset-0 z-50 bg-neutral-900/50 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 px-4 animate-in fade-in duration-150"
        (click)="onBackdropClick($event)"
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
      >
        <div
          class="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
          (click)="$event.stopPropagation()"
        >
          <!-- Search Header -->
          <div class="p-3.5 border-b border-neutral-200 flex items-center gap-3 bg-neutral-50/50">
            <svg class="w-4 h-4 text-neutral-400 shrink-0 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>

            <input
              #searchInput
              type="text"
              [ngModel]="query()"
              (ngModelChange)="onQueryChange($event)"
              placeholder="Type a page, command, or action..."
              class="w-full bg-transparent text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
              (keydown)="onInputKeyDown($event)"
            />

            <kbd class="px-2 py-0.5 text-[10px] font-semibold text-neutral-400 bg-white border border-neutral-200 rounded shadow-2xs shrink-0">
              ESC
            </kbd>
          </div>

          <!-- Results List -->
          <div class="max-h-80 overflow-y-auto p-2 divide-y divide-neutral-100">
            @if (filteredItems().length === 0) {
              <div class="py-10 text-center text-xs text-neutral-400">
                No commands found for "<span class="text-neutral-700 font-medium">{{ query() }}</span>"
              </div>
            } @else {
              @for (item of filteredItems(); track item.id; let idx = $index) {
                <button
                  type="button"
                  (click)="executeItem(item)"
                  (mouseenter)="selectedIndex.set(idx)"
                  class="w-full text-left px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer"
                  [class.bg-[#944434]]="selectedIndex() === idx"
                  [class.text-white]="selectedIndex() === idx"
                  [class.text-neutral-700]="selectedIndex() !== idx"
                  [class.hover:bg-neutral-100]="selectedIndex() !== idx"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <span
                      class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border"
                      [class.bg-white/10]="selectedIndex() === idx"
                      [class.border-white/20]="selectedIndex() === idx"
                      [class.bg-neutral-100]="selectedIndex() !== idx"
                      [class.border-neutral-200]="selectedIndex() !== idx"
                      [class.text-neutral-500]="selectedIndex() !== idx"
                      [class.text-white]="selectedIndex() === idx"
                    >
                      @switch (item.icon) {
                        @case ('plus') { <span>+</span> }
                        @case ('orders') { <span>📦</span> }
                        @case ('payments') { <span>💳</span> }
                        @case ('refunds') { <span>↩️</span> }
                        @case ('product') { <span>🏷️</span> }
                        @case ('category') { <span>📁</span> }
                        @case ('inventory') { <span>📊</span> }
                        @case ('dispatch') { <span>🚚</span> }
                        @case ('users') { <span>👥</span> }
                        @case ('discount') { <span>🎟️</span> }
                        @case ('banners') { <span>🖼️</span> }
                        @case ('reviews') { <span>⭐</span> }
                        @case ('settings') { <span>⚙️</span> }
                        @default { <span>🧭</span> }
                      }
                    </span>

                    <div class="min-w-0">
                      <p class="font-semibold truncate" [class.text-white]="selectedIndex() === idx" [class.text-neutral-900]="selectedIndex() !== idx">
                        {{ item.label }}
                      </p>
                      @if (item.description) {
                        <p class="text-[11px] truncate" [class.text-white/80]="selectedIndex() === idx" [class.text-neutral-400]="selectedIndex() !== idx">
                          {{ item.description }}
                        </p>
                      }
                    </div>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    <span
                      class="px-2 py-0.5 rounded text-[10px] font-medium"
                      [class.bg-white/20]="selectedIndex() === idx"
                      [class.text-white]="selectedIndex() === idx"
                      [class.bg-neutral-100]="selectedIndex() !== idx"
                      [class.text-neutral-500]="selectedIndex() !== idx"
                    >
                      {{ item.category }}
                    </span>
                    @if (selectedIndex() === idx) {
                      <span class="text-white/90 text-xs">↵</span>
                    }
                  </div>
                </button>
              }
            }
          </div>

          <!-- Footer Tips -->
          <div class="px-4 py-2 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-400">
            <div class="flex items-center gap-3">
              <span><kbd class="font-mono bg-white border border-neutral-200 px-1 rounded text-[10px]">↑</kbd> <kbd class="font-mono bg-white border border-neutral-200 px-1 rounded text-[10px]">↓</kbd> Navigate</span>
              <span><kbd class="font-mono bg-white border border-neutral-200 px-1 rounded text-[10px]">↵</kbd> Select</span>
              <span><kbd class="font-mono bg-white border border-neutral-200 px-1 rounded text-[10px]">ESC</kbd> Close</span>
            </div>
            <span>MA Admin Speed Hub</span>
          </div>
        </div>
      </div>
    }
  `,
})
export class CommandPaletteComponent {
  readonly paletteService = inject(CommandPaletteService);
  private readonly router = inject(Router);
  private readonly flags = inject(FEATURE_FLAGS);

  private readonly searchInputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly query = signal('');
  readonly selectedIndex = signal(0);

  private readonly commands: CommandItem[] = [
    // Navigation
    { id: 'nav-dashboard', category: 'Navigation', label: 'Dashboard Overview', description: 'Store analytics, MTD revenue & metrics', path: '/dashboard', icon: 'nav' },
    { id: 'nav-orders', category: 'Navigation', label: 'Orders Pipeline', description: '9-state order fulfillment and tracking', path: '/orders', icon: 'orders' },
    { id: 'nav-payments', category: 'Navigation', label: 'Payments Ledger', description: 'Bakong KHQR payment records and reconciliation', path: '/payments', icon: 'payments' },
    { id: 'nav-refunds', category: 'Navigation', label: 'Refunds Queue', description: 'Approve, reject, and settle customer refund payouts', path: '/refunds', icon: 'refunds' },
    { id: 'nav-products', category: 'Navigation', label: 'Products & Variants Matrix', description: 'SKU pricing, colors, and stock', path: '/products', icon: 'product' },
    { id: 'nav-categories', category: 'Navigation', label: 'Product Categories & Taxonomy', description: 'Departments, categories, and subcategories', path: '/categories', icon: 'category' },
    { id: 'nav-inventory', category: 'Navigation', label: 'Inventory & Stock Radar', description: 'Live stock quantities and out-of-stock alerts', path: '/inventory', icon: 'inventory' },
    { id: 'nav-dispatch', category: 'Navigation', label: 'Dispatch Map', description: 'Live courier telemetry and routing', path: '/dispatch', icon: 'dispatch', featureFlag: 'dispatchMapEnabled' },
    { id: 'nav-couriers', category: 'Navigation', label: 'Couriers Fleet', description: 'Active driver shifts and vehicles', path: '/couriers', icon: 'dispatch', featureFlag: 'couriersEnabled' },
    { id: 'nav-customers', category: 'Navigation', label: 'Customers Directory', description: 'User profiles, roles, account status, and order history', path: '/customers', icon: 'users' },
    { id: 'nav-promotions', category: 'Navigation', label: 'Promotions & Coupons', description: 'Discount codes and active campaigns', path: '/promotions', icon: 'discount' },
    { id: 'nav-banners', category: 'Navigation', label: 'Storefront Banners', description: 'Homepage hero banners, schedules, and carousel order', path: '/banners', icon: 'banners' },
    { id: 'nav-reviews', category: 'Navigation', label: 'Product Reviews', description: 'Browse and remove customer product reviews', path: '/reviews', icon: 'reviews' },
    { id: 'nav-settings', category: 'Navigation', label: 'Store Settings', description: 'Store identity, exchange rate, and payment methods', path: '/settings', icon: 'settings' },

    // Quick Actions
    { id: 'act-new-prod', category: 'Quick Action', label: 'Add New Product', description: 'Publish a new item with variants & images', path: '/products/new', icon: 'plus' },
    { id: 'act-new-cat', category: 'Quick Action', label: 'Add New Category', description: 'Create a new catalog category', path: '/categories', icon: 'plus' },
    { id: 'act-new-sub', category: 'Quick Action', label: 'Add Subcategory', description: 'Add subcategory into category', path: '/categories', icon: 'plus' },
    { id: 'act-new-promo', category: 'Quick Action', label: 'Create Coupon Promotion', description: 'Issue a discount coupon for buyers', path: '/promotions', icon: 'discount' },
  ];

  readonly filteredItems = computed<CommandItem[]>(() => {
    const enabledCommands = this.commands.filter(
      (c) => !c.featureFlag || this.flags[c.featureFlag],
    );
    const q = this.query().toLowerCase().trim();
    if (!q) return enabledCommands;
    return enabledCommands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q)
    );
  });

  @HostListener('window:keydown', ['$event'])
  onGlobalKeyDown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.paletteService.toggle();
      this.resetSelection();
      if (this.paletteService.isOpen()) {
        setTimeout(() => this.searchInputRef()?.nativeElement?.focus(), 50);
      }
    } else if (event.key === 'Escape' && this.paletteService.isOpen()) {
      this.paletteService.close();
    }
  }

  onInputKeyDown(event: KeyboardEvent): void {
    const items = this.filteredItems();
    if (items.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.selectedIndex.update((i) => (i + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.selectedIndex.update((i) => (i - 1 + items.length) % items.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = items[this.selectedIndex()];
      if (item) {
        this.executeItem(item);
      }
    }
  }

  onQueryChange(value: string): void {
    this.query.set(value);
    this.selectedIndex.set(0);
  }

  onBackdropClick(event: MouseEvent): void {
    this.paletteService.close();
  }

  executeItem(item: CommandItem): void {
    this.paletteService.close();
    this.query.set('');
    if (item.action) {
      item.action();
    } else if (item.path) {
      this.router.navigateByUrl(item.path);
    }
  }

  private resetSelection(): void {
    this.query.set('');
    this.selectedIndex.set(0);
  }
}
