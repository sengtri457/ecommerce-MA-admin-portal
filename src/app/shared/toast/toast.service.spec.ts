import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ToastService);
    service.clear();
  });

  it('adds and dismisses toasts correctly', () => {
    const id = service.success('Product saved');
    expect(service.toasts().length).toBe(1);
    expect(service.toasts()[0].message).toBe('Product saved');
    expect(service.toasts()[0].type).toBe('success');

    service.dismiss(id);
    expect(service.toasts().length).toBe(0);
  });

  it('supports error, warning, info convenience methods', () => {
    service.error('Error message');
    service.warning('Warning message');
    service.info('Info message');

    expect(service.toasts().length).toBe(3);
    expect(service.toasts()[0].type).toBe('error');
    expect(service.toasts()[1].type).toBe('warning');
    expect(service.toasts()[2].type).toBe('info');
  });

  it('clears all toasts', () => {
    service.success('T1');
    service.success('T2');
    expect(service.toasts().length).toBe(2);

    service.clear();
    expect(service.toasts().length).toBe(0);
  });
});
