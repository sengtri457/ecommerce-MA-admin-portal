import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AdminSidebarComponent } from './admin-sidebar.component';
import { HeaderComponent } from './header.component';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, AdminSidebarComponent, HeaderComponent],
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
        (closeSidebar)="sidebarOpen.set(false)"
      />

      <!-- Main workspace: offset by 256px (w-64) for the fixed sidebar on lg screens -->
      <div class="lg:pl-64 flex flex-col min-h-screen min-w-0">
        <app-header (toggleSidebar)="sidebarOpen.update(v => !v)" />

        <main class="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class AdminShellComponent {
  protected readonly sidebarOpen = signal(false);
}
