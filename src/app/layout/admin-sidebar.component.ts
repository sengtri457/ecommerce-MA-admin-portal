import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface NavBadge {
  text: string;
  variant: 'live' | 'alert' | 'count' | 'active';
}

interface NavItem {
  label: string;
  path: string;
  icon: string;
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
      class="fixed inset-y-0 left-0 z-30 w-64 h-screen h-dvh bg-[#0E0E12] text-neutral-200 flex flex-col transition-transform duration-200 border-r border-neutral-800/80 lg:translate-x-0"
      [class.-translate-x-full]="!isOpen()"
      [class.translate-x-0]="isOpen()"
    >
      <!-- Brand Header (Fixed at top of sidebar) -->
      <div class="h-20 shrink-0 px-5 flex items-center justify-between border-b border-neutral-800/70">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-black border border-white/15 text-white font-bold flex items-center justify-center text-xs tracking-widest shadow-inner">
            MA
          </div>
          <div>
            <div class="flex items-center gap-2">
              <span class="font-bold text-sm tracking-wider text-white">MA ATELIER</span>
              <span class="px-1.5 py-0.5 text-[10px] font-medium text-neutral-400 bg-neutral-800/90 rounded border border-neutral-700/50">v2.4</span>
            </div>
            <p class="text-[11px] text-neutral-400 tracking-wide mt-0.5">Admin Portal</p>
          </div>
        </div>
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
      </div>

      <!-- Navigation List (Independently scrollable if needed) -->
      <nav class="flex-1 px-3 py-4 space-y-6 overflow-y-auto">
        @for (group of navGroups; track group.title) {
          <div>
            <div class="px-3 pb-2 text-[10px] font-bold text-neutral-500 uppercase tracking-widest">
              {{ group.title }}
            </div>
            <div class="space-y-1">
              @for (item of group.items; track item.path) {
                <a
                  [routerLink]="item.path"
                  routerLinkActive="!bg-[#944434] !text-white font-medium shadow-sm"
                  [routerLinkActiveOptions]="{ exact: item.path === '/dashboard' }"
                  (click)="closeSidebar.emit()"
                  class="group flex items-center justify-between px-3 py-2.5 rounded-xl text-xs text-neutral-300 hover:text-white hover:bg-neutral-800/70 transition-all duration-150 cursor-pointer"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="w-4 h-4 flex items-center justify-center text-neutral-400 group-hover:text-white transition-colors">
                      @switch (item.icon) {
                        @case ('dashboard') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                          </svg>
                        }
                        @case ('fleet') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                          </svg>
                        }
                        @case ('stock') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                          </svg>
                        }
                        @case ('orders') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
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
                        @case ('settings') {
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        }
                      }
                    </span>
                    <span class="truncate">{{ item.label }}</span>
                  </div>

                  <!-- Optional Badge / Dot -->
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
                </a>
              }
            </div>
          </div>
        }
      </nav>

      <!-- User Profile Card (Pinned at bottom of sidebar) -->
      <div class="shrink-0 p-3 border-t border-neutral-800/80 bg-[#0E0E12]">
        <div class="bg-neutral-900/80 rounded-xl p-2.5 flex items-center justify-between border border-neutral-800">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-full bg-neutral-800 border border-neutral-700 text-white font-semibold text-xs flex items-center justify-center shrink-0">
              BS
            </div>
            <div class="min-w-0">
              <p class="text-xs font-semibold text-white truncate">Bun Sengtri</p>
              <p class="text-[10px] text-neutral-400 flex items-center gap-1 mt-0.5 truncate">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"></span>
                Lead Store Admin
              </p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  `,
})
export class AdminSidebarComponent {
  readonly isOpen = input(false);
  readonly closeSidebar = output<void>();

  protected readonly navGroups: NavGroup[] = [
    {
      title: 'Management',
      items: [
        { label: 'Dashboard', path: '/dashboard', icon: 'dashboard', badge: { text: 'Live', variant: 'live' } },
        { label: 'Fleet & Dispatch', path: '/dispatch', icon: 'fleet', dotIndicator: true },
        { label: 'Stock Matrix', path: '/products', icon: 'stock', badge: { text: '3 Alert', variant: 'alert' } },
        { label: 'Order Pipeline', path: '/orders', icon: 'orders', badge: { text: '24', variant: 'count' } },
        { label: 'Couriers Roster', path: '/couriers', icon: 'couriers', badge: { text: '14 Active', variant: 'active' } },
        { label: 'VIP Clients', path: '/customers', icon: 'clients' },
      ],
    },
    {
      title: 'System & Settings',
      items: [
        { label: 'Theme & API Config', path: '/settings', icon: 'settings' },
      ],
    },
  ];
}
