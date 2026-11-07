import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { ConfirmDialogService } from './confirm-dialog.service';
import { CONFIRM_DIALOG_DATA, ConfirmDialogData } from './confirm-dialog.config';

describe('ConfirmDialogComponent', () => {
  let fixture: ComponentFixture<ConfirmDialogComponent>;
  let component: ConfirmDialogComponent;

  beforeEach(async () => {
    const mockData: ConfirmDialogData = {
      title: 'Cancel Order?',
      message: 'This action cannot be undone.',
      confirmText: 'Yes, Cancel',
      cancelText: 'Keep Order',
      danger: true,
    };

    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
      providers: [
        { provide: CONFIRM_DIALOG_DATA, useValue: mockData },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders injected title and message', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#confirm-dialog-title')?.textContent).toContain('Cancel Order?');
    expect(el.querySelector('#confirm-dialog-desc')?.textContent).toContain('This action cannot be undone.');
  });

  it('emits true on confirm click', () => {
    let emitted: boolean | undefined;
    component.result.subscribe((val) => (emitted = val));

    const confirmBtn = fixture.nativeElement.querySelectorAll('button')[1];
    confirmBtn.click();

    expect(emitted).toBe(true);
  });

  it('emits false on cancel click', () => {
    let emitted: boolean | undefined;
    component.result.subscribe((val) => (emitted = val));

    const cancelBtn = fixture.nativeElement.querySelectorAll('button')[0];
    cancelBtn.click();

    expect(emitted).toBe(false);
  });

  it('emits false on Escape key press', () => {
    let emitted: boolean | undefined;
    component.result.subscribe((val) => (emitted = val));

    const event = new KeyboardEvent('keydown', { key: 'Escape' });
    fixture.nativeElement.dispatchEvent(event);

    expect(emitted).toBe(false);
  });

  it('applies danger styling to confirm button when danger is true', () => {
    const confirmBtn = fixture.nativeElement.querySelectorAll('button')[1];
    expect(confirmBtn.className).toContain('bg-red-600');
  });
});

describe('ConfirmDialogService', () => {
  let service: ConfirmDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ConfirmDialogService],
    });
    service = TestBed.inject(ConfirmDialogService);
  });

  it('can be injected', () => {
    expect(service).toBeTruthy();
  });
});
