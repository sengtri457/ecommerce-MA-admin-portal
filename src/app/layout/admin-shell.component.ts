import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AdminSidebarComponent } from './admin-sidebar.component';
import { HeaderComponent } from './header.component';
import { ToastContainerComponent } from '../shared/toast/toast-container.component';
import { CommandPaletteComponent } from '../shared/command-palette/command-palette.component';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    AdminSidebarComponent,
    HeaderComponent,
    ToastContainerComponent,
    CommandPaletteComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-[#F8F9FA] text-neutral-900 relative">
      <!-- Mobile sidebar backdrop -->
      @if (sidebarOpen()) {
        <div
          (click)="sidebarOpen.set(false)"
          class="fixed inset-0 bg-neutral-900/50 z-20 lg:hidden backdrop-blur-xs"
        ></div>
      }

      <!-- Fixed Full-Height Sidebar (100vh) -->
      <app-admin-sidebar
        [isOpen]="sidebarOpen()"
        [isCollapsed]="sidebarCollapsed()"
        (closeSidebar)="sidebarOpen.set(false)"
        (toggleCollapse)="sidebarCollapsed.update(v => !v)"
      />

      <!-- Main workspace: smoothly adjusts padding based on sidebarCollapsed state -->
      <div
        class="transition-all duration-300 ease-in-out flex flex-col min-h-screen min-w-0"
        [class.lg:pl-64]="!sidebarCollapsed()"
        [class.lg:pl-20]="sidebarCollapsed()"
      >
        <app-header (toggleSidebar)="sidebarOpen.update(v => !v)" />

        <main class="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0">
          <router-outlet />
        </main>
      </div>

      <!-- Global Command Palette (⌘K) -->
      <app-command-palette />

      <!-- Global Toast Notifications Stack -->
      <app-toast-container />
    </div>
  `,
})
export class AdminShellComponent {
  protected readonly sidebarOpen = signal(false);
  protected readonly sidebarCollapsed = signal(false);
}
