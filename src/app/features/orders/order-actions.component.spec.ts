import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OrderActionsComponent } from './order-actions.component';
import { OrdersApi } from '../../api/orders.api';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { Order } from '../../models/order';

describe('OrderActionsComponent', () => {
  let fixture: ComponentFixture<OrderActionsComponent>;
  let component: OrderActionsComponent;
  let mockApi: {
    transition: ReturnType<typeof vi.fn>;
    getCourierSuggestions: ReturnType<typeof vi.fn>;
    assignCourier: ReturnType<typeof vi.fn>;
  };
  let mockConfirmDialog: {
    open: ReturnType<typeof vi.fn>;
  };

  const createOrder = (status: Order['status']): Order => ({
    id: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    customerName: 'Bopha Vorn',
    customerPhone: '+855 12 887 766',
    deliveryAddress: '#45 St 214, Daun Penh, Phnom Penh',
    totalAmount: 48.5,
    status,
    items: [],
    createdAt: '2026-11-07T12:30:00Z',
    updatedAt: '2026-11-07T12:30:00Z',
  });

  beforeEach(() => {
    mockApi = {
      transition: vi.fn().mockResolvedValue({ id: 'ord-1001', status: 'PAID' }),
      getCourierSuggestions: vi.fn().mockResolvedValue([]),
      assignCourier: vi.fn().mockResolvedValue({ id: 'ord-1001', status: 'DISPATCHED' }),
    };

    mockConfirmDialog = {
      open: vi.fn().mockResolvedValue(true),
    };

    TestBed.configureTestingModule({
      imports: [OrderActionsComponent],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        { provide: OrdersApi, useValue: mockApi },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
      ],
    });

    fixture = TestBed.createComponent(OrderActionsComponent);
    component = fixture.componentInstance;
  });

  it('renders "Verify Payment" and "Cancel Order" buttons for PAYMENT_PENDING', () => {
    fixture.componentRef.setInput('order', createOrder('PAYMENT_PENDING'));
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button');
    const labels = Array.from(buttons).map((b: any) => b.textContent.trim());

    expect(labels.some((l) => l.includes('Verify Payment'))).toBe(true);
    expect(labels.some((l) => l.includes('Cancel Order'))).toBe(true);
  });

  it('calls confirmDialog.open when clicking Cancel on PAYMENT_PENDING order', async () => {
    fixture.componentRef.setInput('order', createOrder('PAYMENT_PENDING'));
    fixture.detectChanges();

    await component.onCancelClicked();

    expect(mockConfirmDialog.open).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Cancel Order',
        danger: true,
      })
    );
    expect(mockApi.transition).toHaveBeenCalledWith('ord-1001', 'CANCELLED');
  });

  it('does NOT call transition if Cancel confirmation is declined', async () => {
    mockConfirmDialog.open.mockResolvedValueOnce(false);
    fixture.componentRef.setInput('order', createOrder('PAYMENT_PENDING'));
    fixture.detectChanges();

    await component.onCancelClicked();

    expect(mockConfirmDialog.open).toHaveBeenCalled();
    expect(mockApi.transition).not.toHaveBeenCalled();
  });

  it('renders "Start Fulfillment" for PAID order', () => {
    fixture.componentRef.setInput('order', createOrder('PAID'));
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Start Fulfillment');
    expect(text).not.toContain('Verify Payment');
  });

  it('renders "Mark Ready for Pickup" for PROCESSING order', () => {
    fixture.componentRef.setInput('order', createOrder('PROCESSING'));
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Mark Ready for Pickup');
  });

  it('renders "Assign & Dispatch Courier" for READY_FOR_PICKUP order', () => {
    fixture.componentRef.setInput('order', createOrder('READY_FOR_PICKUP'));
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Assign & Dispatch Courier');
  });

  it('renders "Open Live Tracker" link for DISPATCHED order', () => {
    fixture.componentRef.setInput('order', createOrder('DISPATCHED'));
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a');
    expect(link).toBeTruthy();
    expect(link.textContent).toContain('Open Live Tracker');
  });

  it('renders "Open Live Tracker" link for OUT_FOR_DELIVERY order', () => {
    fixture.componentRef.setInput('order', createOrder('OUT_FOR_DELIVERY'));
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a');
    expect(link).toBeTruthy();
    expect(link.textContent).toContain('Open Live Tracker');
    expect(fixture.nativeElement.textContent).toContain('Confirm Delivered');
  });

  it('renders Delivered label for DELIVERED order', () => {
    fixture.componentRef.setInput('order', createOrder('DELIVERED'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Delivered');
  });

  it('renders Order Cancelled label for CANCELLED order', () => {
    fixture.componentRef.setInput('order', createOrder('CANCELLED'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Order Cancelled');
  });

  it('renders Order Refunded label for REFUNDED order', () => {
    fixture.componentRef.setInput('order', createOrder('REFUNDED'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Order Refunded');
  });
});
