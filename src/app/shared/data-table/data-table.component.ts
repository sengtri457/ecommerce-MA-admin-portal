import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ColumnDef,
  FlexRender,
  PaginationState,
  Row,
  SortingState,
  StockFeatures,
  createCoreRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  injectTable,
  stockFeatures,
  tableFeatures,
} from '@tanstack/angular-table';
import { toDebouncedSignal } from '../utils/use-debounced';

const features = tableFeatures(stockFeatures);

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [CommonModule, FormsModule, FlexRender],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border border-neutral-200 rounded-xl overflow-hidden bg-white shadow-xs">
      <!-- Search & Filter bar -->
      @if (showFilter()) {
        <div class="p-4 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-neutral-50/50">
          <div class="relative w-full sm:max-w-sm">
            <input
              type="text"
              [ngModel]="globalFilter()"
              (ngModelChange)="onFilterInput($event)"
              [placeholder]="filterPlaceholder()"
              aria-label="Search table"
              data-testid="data-table-search-input"
              class="w-full pl-9 pr-3 py-1.5 border border-neutral-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
            />
            <svg
              class="w-4 h-4 text-neutral-400 absolute left-3 top-2.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          <div class="flex items-center gap-2 text-xs text-neutral-500">
            <label for="data-table-page-size">Show</label>
            <select
              id="data-table-page-size"
              [ngModel]="effectivePageSize()"
              (ngModelChange)="setPageSize($event)"
              data-testid="data-table-page-size"
              class="px-2 py-1 border border-neutral-300 rounded bg-white text-xs font-medium focus:outline-none cursor-pointer"
            >
              <option [value]="10">10</option>
              <option [value]="20">20</option>
              <option [value]="25">25</option>
              <option [value]="50">50</option>
            </select>
            <span>entries</span>
          </div>
        </div>
      }

      <!-- Table view -->
      <div class="overflow-x-auto min-h-[160px]">
        <table class="w-full text-left text-sm border-collapse">
          <thead class="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600 font-semibold uppercase tracking-wider">
            @for (headerGroup of table.getHeaderGroups(); track headerGroup.id) {
              <tr>
                @for (header of headerGroup.headers; track header.id) {
                  <th
                    scope="col"
                    class="py-3 px-4 select-none whitespace-nowrap"
                    [class.cursor-pointer]="header.column.getCanSort()"
                    [class.hover:bg-neutral-100]="header.column.getCanSort()"
                    (click)="header.column.getToggleSortingHandler()?.($event)"
                    [attr.aria-sort]="header.column.getIsSorted() ? (header.column.getIsSorted() === 'asc' ? 'ascending' : 'descending') : undefined"
                  >
                    <div class="flex items-center gap-1.5">
                      <ng-container *flexRender="header.column.columnDef.header; props: header.getContext(); let headerContent">
                        {{ headerContent }}
                      </ng-container>

                      @if (header.column.getCanSort()) {
                        <span class="text-neutral-400 text-xs" aria-hidden="true">
                          @switch (header.column.getIsSorted()) {
                            @case ('asc') { <span>↑</span> }
                            @case ('desc') { <span>↓</span> }
                            @default { <span class="opacity-30">↕</span> }
                          }
                        </span>
                      }
                    </div>
                  </th>
                }
              </tr>
            }
          </thead>

          <tbody class="divide-y divide-neutral-100">
            @if (loading()) {
              <!-- Skeleton Loading rows -->
              @for (i of skeletonRows; track i) {
                <tr class="animate-pulse">
                  @for (col of columns(); track $index) {
                    <td class="py-3.5 px-4">
                      <div class="h-4 bg-neutral-200 rounded w-3/4"></div>
                    </td>
                  }
                </tr>
              }
            } @else if (error()) {
              <!-- Error state -->
              <tr>
                <td [attr.colspan]="columns().length" class="p-8 text-center">
                  <div class="max-w-md mx-auto text-red-600">
                    <svg class="w-8 h-8 mx-auto mb-2 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p class="font-medium text-sm">{{ error() }}</p>
                  </div>
                </td>
              </tr>
            } @else if (table.getRowModel().rows.length === 0) {
              <!-- Empty state -->
              <tr>
                <td [attr.colspan]="columns().length" class="p-12 text-center text-neutral-500">
                  <svg class="w-10 h-10 mx-auto text-neutral-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                  </svg>
                  <p class="font-medium text-sm text-neutral-700">{{ emptyMessage() }}</p>
                  <p class="text-xs text-neutral-400 mt-1">Try adjusting your filters or search keywords.</p>
                  @if (globalFilter()) {
                    <button
                      type="button"
                      (click)="clearSearch()"
                      class="mt-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 rounded-lg cursor-pointer transition-colors"
                    >
                      Clear Search Filter
                    </button>
                  }
                </td>
              </tr>
            } @else {
              <!-- Data rows -->
              @for (row of table.getRowModel().rows; track row.id) {
                <tr
                  (click)="onRowClicked(row)"
                  class="hover:bg-neutral-50/80 transition-colors cursor-pointer"
                >
                  @for (cell of row.getVisibleCells(); track cell.id) {
                    <td class="py-3 px-4 whitespace-nowrap">
                      <ng-container *flexRender="cell.column.columnDef.cell; props: cell.getContext(); let cellContent">
                        {{ cellContent }}
                      </ng-container>
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      <!-- Pagination bar -->
      @if (!loading() && !error() && table.getRowModel().rows.length > 0) {
        <div class="px-4 py-3 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-600">
          <div data-testid="data-table-summary">
            Showing
            <span class="font-semibold text-neutral-900">{{ startIndex() }}</span>
            to
            <span class="font-semibold text-neutral-900">{{ endIndex() }}</span>
            of
            <span class="font-semibold text-neutral-900">{{ totalRows() }}</span>
            results
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              (click)="goToPreviousPage()"
              [disabled]="!canGoPrevious()"
              data-testid="data-table-prev-btn"
              class="px-2.5 py-1 border border-neutral-300 rounded-md bg-white hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors cursor-pointer"
            >
              Previous
            </button>
            <span class="px-2 text-neutral-700" data-testid="data-table-page-indicator">
              Page <span class="font-semibold">{{ currentPage() }}</span> of <span class="font-semibold">{{ pageCount() }}</span>
            </span>
            <button
              type="button"
              (click)="goToNextPage()"
              [disabled]="!canGoNext()"
              data-testid="data-table-next-btn"
              class="px-2.5 py-1 border border-neutral-300 rounded-md bg-white hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class DataTableComponent<T extends Record<string, any>> {
  readonly data = input.required<T[]>();
  readonly columns = input.required<ColumnDef<StockFeatures, T, any>[]>();
  readonly loading = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly emptyMessage = input<string>('No records found.');
  readonly showFilter = input<boolean>(true);
  readonly filterPlaceholder = input<string>('Search table...');
  readonly initialPageSize = input<number>(10);

  // Optional server-side manual pagination & debounced search mode (Phase 11)
  readonly manualPagination = input<boolean>(false);
  readonly totalElements = input<number>(0);
  readonly pageIndex = input<number>(0);
  readonly pageSize = input<number | null>(null);

  readonly rowClick = output<T>();
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();
  readonly searchChange = output<string>();

  protected readonly sorting = signal<SortingState>([]);
  protected readonly pagination = signal<PaginationState>({ pageIndex: 0, pageSize: 10 });
  protected readonly globalFilter = signal<string>('');
  protected readonly debouncedSearch = toDebouncedSignal(this.globalFilter, 300);

  private hasEmittedSearchOnce = false;
  private lastEmittedSearch = '';

  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  protected readonly effectivePageIndex = computed<number>(() =>
    this.manualPagination() ? Math.max(0, this.pageIndex()) : this.pagination().pageIndex,
  );

  protected readonly effectivePageSize = computed<number>(() => {
    if (this.manualPagination()) {
      return this.pageSize() ?? this.initialPageSize();
    }
    return this.pagination().pageSize;
  });

  constructor() {
    effect(() => {
      const size = this.pageSize() ?? this.initialPageSize();
      this.pagination.update((prev) => (prev.pageSize === size ? prev : { ...prev, pageSize: size }));
    });

    effect(() => {
      const query = this.debouncedSearch();
      if (!this.hasEmittedSearchOnce) {
        this.hasEmittedSearchOnce = true;
        this.lastEmittedSearch = query;
        return;
      }
      if (query === this.lastEmittedSearch) {
        return;
      }
      this.lastEmittedSearch = query;

      if (this.manualPagination()) {
        this.searchChange.emit(query);
        this.pageChange.emit(0);
      } else {
        this.pagination.update((prev) => ({ ...prev, pageIndex: 0 }));
      }
    });
  }

  protected readonly table = injectTable(() => {
    const manual = this.manualPagination();
    const activePagination: PaginationState = {
      pageIndex: this.effectivePageIndex(),
      pageSize: this.effectivePageSize(),
    };

    return {
      features,
      data: this.data(),
      columns: this.columns(),
      manualPagination: manual,
      manualFiltering: manual,
      rowCount: manual ? this.totalElements() : undefined,
      createCoreRowModel: createCoreRowModel(),
      createSortedRowModel: createSortedRowModel(),
      createPaginatedRowModel: createPaginatedRowModel(),
      createFilteredRowModel: createFilteredRowModel(),
      state: {
        sorting: this.sorting(),
        pagination: activePagination,
        globalFilter: manual ? '' : this.globalFilter(),
      },
      onSortingChange: (updater) => {
        this.sorting.update(typeof updater === 'function' ? updater : () => updater);
      },
      onPaginationChange: (updater) => {
        const next = typeof updater === 'function' ? updater(activePagination) : updater;
        this.pagination.set(next);
        if (manual) {
          if (next.pageSize !== activePagination.pageSize) {
            this.pageSizeChange.emit(next.pageSize);
            this.pageChange.emit(0);
          } else if (next.pageIndex !== activePagination.pageIndex) {
            this.pageChange.emit(next.pageIndex);
          }
        }
      },
      onGlobalFilterChange: (updater) => {
        this.globalFilter.update(typeof updater === 'function' ? updater : () => updater);
      },
    };
  });

  protected readonly totalRows = computed(() =>
    this.manualPagination() ? this.totalElements() : this.table.getFilteredRowModel().rows.length,
  );

  protected readonly currentPage = computed(() => this.effectivePageIndex() + 1);

  protected readonly pageCount = computed(() => {
    if (this.manualPagination()) {
      const size = Math.max(1, this.effectivePageSize());
      return Math.max(1, Math.ceil(this.totalElements() / size));
    }
    return Math.max(1, this.table.getPageCount());
  });

  protected readonly startIndex = computed(() => {
    if (this.totalRows() === 0) return 0;
    return this.effectivePageIndex() * this.effectivePageSize() + 1;
  });

  protected readonly endIndex = computed(() =>
    Math.min(this.totalRows(), (this.effectivePageIndex() + 1) * this.effectivePageSize()),
  );

  protected readonly canGoPrevious = computed(() =>
    this.manualPagination() ? this.effectivePageIndex() > 0 : this.table.getCanPreviousPage(),
  );

  protected readonly canGoNext = computed(() =>
    this.manualPagination()
      ? this.effectivePageIndex() + 1 < this.pageCount()
      : this.table.getCanNextPage(),
  );

  protected onFilterInput(value: string): void {
    this.globalFilter.set(value);
  }

  protected clearSearch(): void {
    this.globalFilter.set('');
  }

  protected goToPreviousPage(): void {
    if (!this.canGoPrevious()) return;
    if (this.manualPagination()) {
      this.pageChange.emit(this.effectivePageIndex() - 1);
    } else {
      this.table.previousPage();
    }
  }

  protected goToNextPage(): void {
    if (!this.canGoNext()) return;
    if (this.manualPagination()) {
      this.pageChange.emit(this.effectivePageIndex() + 1);
    } else {
      this.table.nextPage();
    }
  }

  protected onRowClicked(row: Row<StockFeatures, T>): void {
    this.rowClick.emit(row.original);
  }

  protected setPageSize(val: string | number): void {
    const size = Number(val);
    if (this.manualPagination()) {
      this.pageSizeChange.emit(size);
      this.pageChange.emit(0);
    } else {
      this.table.setPageSize(size);
    }
  }
}
