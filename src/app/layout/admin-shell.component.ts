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
    <div class="min-h-screen flex bg-neutral-50 text-neutral-900">
      <!-- Mobile sidebar backdrop -->
      @if (sidebarOpen()) {
        <div
          (click)="sidebarOpen.set(false)"
          class="fixed inset-0 bg-neutral-900/50 z-20 lg:hidden backdrop-blur-xs"
        ></div>
      }

      <!-- Sidebar -->
      <app-admin-sidebar
        [isOpen]="sidebarOpen()"
        (closeSidebar)="sidebarOpen.set(false)"
      />

      <!-- Main workspace -->
      <div class="flex-1 flex flex-col min-w-0">
        <app-header (toggleSidebar)="sidebarOpen.update(v => !v)" />

        <main class="flex-1 p-6 overflow-y-auto">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class AdminShellComponent {
  protected readonly sidebarOpen = signal(false);
}
