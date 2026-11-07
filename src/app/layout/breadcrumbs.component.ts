import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';

interface BreadcrumbItem {
  label: string;
  url: string;
}

@Component({
  selector: 'app-breadcrumbs',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Breadcrumb" class="flex items-center text-sm text-neutral-500">
      <ol class="flex items-center space-x-2">
        <li>
          <a routerLink="/dashboard" class="hover:text-neutral-900 transition-colors">Admin</a>
        </li>
        @for (item of breadcrumbs(); track item.url) {
          <li class="flex items-center space-x-2">
            <span class="text-neutral-400">/</span>
            <a [routerLink]="item.url" class="capitalize hover:text-neutral-900 transition-colors font-medium text-neutral-700">
              {{ item.label }}
            </a>
          </li>
        }
      </ol>
    </nav>
  `,
})
export class BreadcrumbsComponent {
  private readonly router = inject(Router);

  private readonly navEnd = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  protected readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const url = this.navEnd();
    if (!url || url === '/' || url === '/dashboard') return [];

    const segments = url.split('?')[0].split('/').filter(Boolean);
    let accum = '';

    return segments.map((seg) => {
      accum += `/${seg}`;
      return {
        label: seg.replace(/-/g, ' '),
        url: accum,
      };
    });
  });
}
