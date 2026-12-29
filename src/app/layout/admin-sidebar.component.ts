import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

interface NavBadge {
  text: string;
  variant: 'live' | 'alert' | 'count' | 'active';
}

interface NavItem {
  label: string;
  path: string;
  icon: 'dashboard' | 'fleet' | 'stock' | 'category' | 'inventory' | 'orders' | 'couriers' | 'clients' | 'discount' | 'reviews' | 'settings';
  badge?: NavBadge;
  dotIndicator?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      class="fixed inset-y-0 left-0 z-30 h-screen h-dvh bg-[#0E0E12] text-neutral-200 flex flex-col transition-all duration-300 ease-in-out border-r border-neutral-800/80"
      [class.w-64]="!isCollapsed()"
      [class.w-20]="isCollapsed()"
      [class.-translate-x-full]="!isOpen()"
      [class.translate-x-0]="isOpen()"
      [class.lg:translate-x-0]="true"
    >
      <!-- Brand Header -->
      <div
        class="h-20 shrink-0 px-4 flex items-center border-b border-neutral-800/70"
        [class.justify-between]="!isCollapsed()"
        [class.justify-center]="isCollapsed()"
      >
        <div class="flex items-center gap-3 overflow-hidden">
          <div
            class="w-10 h-10 rounded-xl bg-black border border-white/15 text-white font-bold flex items-center justify-center text-xs tracking-widest shadow-inner shrink-0"
            title="MA Atelier"
          >
            MA
          </div>
          @if (!isCollapsed()) {
            <div class="min-w-0 transition-opacity duration-200">
              <div class="flex items-center gap-1.5">
                <span class="font-bold text-sm tracking-wider text-white truncate">MA ATELIER</span>
                <span class="px-1.5 py-0.5 text-[9px] font-semibold text-neutral-400 bg-neutral-800/90 rounded border border-neutral-700/50">v2.4</span>
              </div>
              <p class="text-[11px] text-neutral-400 tracking-wide mt-0.5 truncate">Admin Portal</p>
            </div>
          }
        </div>

        <!-- Mobile close button -->
        <button
          type="button"
          (click)="closeSidebar.emit()"
          class="lg:hidden p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 cursor-pointer"
          aria-label="Close navigation"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <!-- Desktop collapse toggle button -->
        <button
          type="button"
          (click)="toggleCollapse.emit()"
          class="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800/80 cursor-pointer transition-colors"
          [attr.title]="isCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
          [attr.aria-label]="isCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
        >
          <svg
            class="w-4 h-4 transition-transform duration-300"
            [class.rotate-180]="isCollapsed()"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      </div>

      <!-- Navigation List -->
      <nav class="flex-1 px-3 py-4 space-y-5 overflow-y-auto overflow-x-hidden">
        @for (group of navGroups; track group.title) {
          <div>
            @if (!isCollapsed()) {
              <div class="px-3 pb-2 text-[10px] font-bold text-neutral-500 uppercase tracking-widest truncate">
                {{ group.title }}
              </div>
            } @else {
              <div class="h-px bg-neutral-800/80 mx-2 my-2"></div>
            }

            <div class="space-y-1">
              @for (item of group.items; track item.path) {
                <a
                  [routerLink]="item.path"
                  routerLinkActive="!bg-[#944434] !text-white font-medium shadow-sm"
                  [routerLinkActiveOptions]="{ exact: item.path === '/dashboard' }"
                  (click)="closeSidebar.emit()"
                  [title]="item.label"
                  class="group relative flex items-center rounded-xl text-xs text-neutral-300 hover:text-white hover:bg-neutral-800/70 transition-all duration-150 cursor-pointer"
                  [class.px-3]="!isCollapsed()"
                  [class.py-2.5]="!isCollapsed()"
                  [class.justify-between]="!isCollapsed()"
                  [class.p-2.5]="isCollapsed()"
                  [class.justify-center]="isCollapsed()"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="w-4 h-4 relative flex items-center justify-center text-neutral-400 group-hover:text-white transition-colors shrink-0">
                      @switch (item.icon) {
                        @case ('dashboard') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                          </svg>
                        }
                        @case ('category') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                          </svg>
                        }
                        @case ('stock') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                          </svg>
                        }
                        @case ('inventory') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                          </svg>
                        }
                        @case ('orders') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                        }
                        @case ('fleet') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                          </svg>
                        }
                        @case ('couriers') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                          </svg>
                        }
                        @case ('clients') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        }
                        @case ('discount') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                          </svg>
                        }
                        @case ('reviews') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                          </svg>
                        }
                        @case ('settings') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        }
                      }

                      @if (isCollapsed()) {
                        @if (item.badge?.variant === 'alert') {
                          <span class="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#0E0E12]"></span>
                        } @else if (item.dotIndicator) {
                          <span class="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#0E0E12]"></span>
                        }
                      }
                    </span>

                    @if (!isCollapsed()) {
                      <span class="truncate">{{ item.label }}</span>
                    }
                  </div>

                  <!-- Badges when expanded -->
                  @if (!isCollapsed()) {
                    @if (item.badge) {
                      @switch (item.badge.variant) {
                        @case ('live') {
                          <span class="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-white/20 text-white tracking-wide">
                            {{ item.badge.text }}
                          </span>
                        }
                        @case ('alert') {
                          <span class="px-2 py-0.5 text-[10px] font-medium rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            {{ item.badge.text }}
                          </span>
                        }
                        @case ('count') {
                          <span class="px-2 py-0.5 text-[10px] font-medium rounded-full bg-neutral-800 text-neutral-400 border border-neutral-700/60">
                            {{ item.badge.text }}
                          </span>
                        }
                        @case ('active') {
                          <span class="px-2 py-0.5 text-[10px] font-medium rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            {{ item.badge.text }}
                          </span>
                        }
                      }
                    } @else if (item.dotIndicator) {
                      <span class="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]"></span>
                    }
                  }
                </a>
              }
            </div>
          </div>
        }
      </nav>

      <!-- User Profile Card -->
      <div class="shrink-0 p-3 border-t border-neutral-800/80 bg-[#0E0E12]">
        <div
          class="bg-neutral-900/80 rounded-xl border border-neutral-800 transition-all duration-200"
          [class.p-2.5]="!isCollapsed()"
          [class.p-2]="isCollapsed()"
          [class.flex]="true"
          [class.items-center]="true"
          [class.justify-center]="isCollapsed()"
          [class.justify-between]="!isCollapsed()"
        >
          <div class="flex items-center gap-2.5 min-w-0" [title]="isCollapsed() ? displayName() + ' (' + roleLabel() + ')' : ''">
            <div class="relative w-8 h-8 rounded-full bg-neutral-800 border border-neutral-700 text-white font-semibold text-xs flex items-center justify-center shrink-0" data-testid="sidebar-user-initials">
              {{ userInitials() }}
              @if (isCollapsed()) {
                <span class="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-neutral-900"></span>
              }
            </div>
            @if (!isCollapsed()) {
              <div class="min-w-0">
                <p class="text-xs font-semibold text-white truncate" data-testid="sidebar-user-name">{{ displayName() }}</p>
                <p class="text-[10px] text-neutral-400 flex items-center gap-1 mt-0.5 truncate" data-testid="sidebar-user-role">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"></span>
                  {{ roleLabel() }}
                </p>
              </div>
            }
          </div>
        </div>
      </div>
    </aside>
  `,
})
export class AdminSidebarComponent {
  private readonly auth = inject(AuthService, { optional: true });

  readonly isOpen = input(false);
  readonly isCollapsed = input(false);
  readonly closeSidebar = output<void>();
  readonly toggleCollapse = output<void>();

  protected readonly displayName = computed(() => {
    const profile = typeof this.auth?.profile === 'function' ? this.auth.profile() : null;
    const fullName = profile?.fullName?.trim();
    if (fullName) {
      return fullName;
    }
    return profile?.email || 'Administrator';
  });

  protected readonly roleLabel = computed(() => {
    const profile = typeof this.auth?.profile === 'function' ? this.auth.profile() : null;
    switch (profile?.role) {
      case 'ROLE_ADMIN':
        return 'Store Admin';
      case 'ROLE_STAFF':
        return 'Store Staff';
      case 'ROLE_COURIER':
        return 'Courier';
      case 'ROLE_CUSTOMER':
        return 'Customer';
      default:
        return 'Administrator';
    }
  });

  protected readonly userInitials = computed(() => {
    const name = this.displayName().trim();
    const parts = name.split(/[\s@._-]+/).filter((p) => p.length > 0);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || 'AD';
  });

  protected readonly navGroups: NavGroup[] = [
    {
      title: 'Overview',
      items: [
        { label: 'Dashboard', path: '/dashboard', icon: 'dashboard', badge: { text: 'Live', variant: 'live' } },
      ],
    },
    {
      title: 'Catalog & Stock',
      items: [
        { label: 'Products Matrix', path: '/products', icon: 'stock' },
        { label: 'Categories', path: '/categories', icon: 'category' },
        { label: 'Inventory Stock', path: '/inventory', icon: 'inventory', badge: { text: 'Stock Alert', variant: 'alert' } },
      ],
    },
    {
      title: 'Fulfillment & Ops',
      items: [
        { label: 'Orders Pipeline', path: '/orders', icon: 'orders', badge: { text: '24', variant: 'count' } },
        { label: 'Dispatch Map', path: '/dispatch', icon: 'fleet', dotIndicator: true },
        { label: 'Couriers Fleet', path: '/couriers', icon: 'couriers', badge: { text: '14 Active', variant: 'active' } },
      ],
    },
    {
      title: 'Growth & Loyalty',
      items: [
        { label: 'Customers', path: '/customers', icon: 'clients' },
        { label: 'Promotions', path: '/promotions', icon: 'discount', badge: { text: 'Active', variant: 'active' } },
        { label: 'Product Reviews', path: '/reviews', icon: 'reviews' },
      ],
    },
    {
      title: 'Settings',
      items: [
        { label: 'System Settings', path: '/settings', icon: 'settings' },
      ],
    },
  ];
}
