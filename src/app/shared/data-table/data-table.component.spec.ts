import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ColumnDef, StockFeatures } from '@tanstack/angular-table';
import { DataTableComponent } from './data-table.component';

interface TestUser {
  id: string;
  name: string;
  email: string;
}

const TEST_COLUMNS: ColumnDef<StockFeatures, TestUser, any>[] = [
  {
    accessorKey: 'id',
    header: 'ID',
  },
  {
    accessorKey: 'name',
    header: 'Name',
  },
  {
    accessorKey: 'email',
    header: 'Email',
  },
];

const TEST_DATA: TestUser[] = [
  { id: '1', name: 'Alice Smith', email: 'alice@example.com' },
  { id: '2', name: 'Bob Jones', email: 'bob@example.com' },
  { id: '3', name: 'Charlie Brown', email: 'charlie@example.com' },
];

@Component({
  standalone: true,
  imports: [DataTableComponent],
  template: `
    <app-data-table
      [data]="data()"
      [columns]="columns"
      [loading]="loading()"
      [error]="error()"
      [emptyMessage]="emptyMessage()"
      [manualPagination]="manualPagination()"
      [totalElements]="totalElements()"
      [pageIndex]="pageIndex()"
      [pageSize]="pageSize()"
      (rowClick)="onRowClick($event)"
      (pageChange)="onPageChange($event)"
      (pageSizeChange)="onPageSizeChange($event)"
      (searchChange)="onSearchChange($event)"
    />
  `,
})
class TestHostComponent {
  data = signal<TestUser[]>(TEST_DATA);
  columns = TEST_COLUMNS;
  loading = signal(false);
  error = signal<string | null>(null);
  emptyMessage = signal('No users available.');
  manualPagination = signal(false);
  totalElements = signal(0);
  pageIndex = signal(0);
  pageSize = signal<number | null>(null);
  clickedRow: TestUser | null = null;
  pageChanges: number[] = [];
  pageSizeChanges: number[] = [];
  searchChanges: string[] = [];

  onRowClick(row: TestUser): void {
    this.clickedRow = row;
  }

  onPageChange(page: number): void {
    this.pageChanges.push(page);
    this.pageIndex.set(page);
  }

  onPageSizeChange(size: number): void {
    this.pageSizeChanges.push(size);
    this.pageSize.set(size);
  }

  onSearchChange(query: string): void {
    this.searchChanges.push(query);
  }
}

describe('DataTableComponent', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders table headers and data rows correctly', () => {
    const el = fixture.nativeElement as HTMLElement;
    const headers = el.querySelectorAll('th');
    expect(headers.length).toBe(3);
    expect(headers[0].textContent).toContain('ID');
    expect(headers[1].textContent).toContain('Name');
    expect(headers[2].textContent).toContain('Email');

    const rows = el.querySelectorAll('tbody tr');
    expect(rows.length).toBe(3);
    expect(rows[0].textContent).toContain('Alice Smith');
  });

  it('shows loading skeleton when loading is true', () => {
    host.loading.set(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const skeletonRows = el.querySelectorAll('tbody tr.animate-pulse');
    expect(skeletonRows.length).toBe(5);
  });

  it('shows error message when error is provided', () => {
    host.error.set('Failed to fetch data from API');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Failed to fetch data from API');
  });

  it('shows empty message when data is empty and not loading', () => {
    host.data.set([]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('No users available.');
  });

  it('emits rowClick when a row is clicked', () => {
    const el = fixture.nativeElement as HTMLElement;
    const firstRow = el.querySelector('tbody tr') as HTMLElement;
    firstRow.click();

    expect(host.clickedRow).toEqual(TEST_DATA[0]);
  });

  it('supports manual server-side pagination, page size reset, and debounced searchChange', async () => {
    host.manualPagination.set(true);
    host.totalElements.set(45);
    host.pageSize.set(20);
    host.pageIndex.set(0);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="data-table-summary"]')?.textContent).toContain('1');
    expect(el.querySelector('[data-testid="data-table-summary"]')?.textContent).toContain('45');
    expect(el.querySelector('[data-testid="data-table-page-indicator"]')?.textContent).toContain(
      'Page 1 of 3',
    );

    const nextBtn = el.querySelector('[data-testid="data-table-next-btn"]') as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();
    expect(host.pageChanges).toContain(1);
    expect(el.querySelector('[data-testid="data-table-page-indicator"]')?.textContent).toContain(
      'Page 2 of 3',
    );

    const searchInput = el.querySelector(
      '[data-testid="data-table-search-input"]',
    ) as HTMLInputElement;
    searchInput.value = 'Alice';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    await new Promise((r) => setTimeout(r, 360));
    fixture.detectChanges();

    expect(host.searchChanges).toEqual(['Alice']);
    expect(host.pageIndex()).toBe(0);
  });
});
