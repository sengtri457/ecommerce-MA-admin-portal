import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  injectMutation,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { OrdersApi } from '../../api/orders.api';
import { normalizeApiError } from '../../core/http/api-adapter';
import {
  AdminPaymentDetail,
  OrderDetail,
  OrderStatus,
  OrderTransitionAction,
  getAllowedOrderTransitions,
  formatOrderCurrency,
  isCashOnDelivery,
} from '../../models/order';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-order-actions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-3">
      @if (actionError()) {
        <div
          class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start justify-between gap-2"
          data-testid="order-action-error"
        >
          <span>{{ actionError() }}</span>
          <button
            type="button"
            (click)="actionError.set(null)"
            class="text-rose-500 hover:text-rose-800 font-semibold cursor-pointer shrink-0"
            aria-label="Dismiss error"
          >
            &times;
          </button>
        </div>
      }

      @if (hasTransitionActions()) {
        <div>
          <label for="order-action-note" class="block text-[11px] font-medium text-neutral-600 mb-1">
            Admin Note (optional, max 500 characters)
          </label>
          <input
            id="order-action-note"
            type="text"
            maxlength="500"
            [ngModel]="actionNote()"
            (ngModelChange)="actionNote.set($event)"
            [disabled]="isBusy()"
            placeholder="Add an audit note for this status change..."
            data-testid="order-action-note-input"
            class="w-full px-3 py-1.5 text-xs bg-white border border-neutral-300 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 disabled:opacity-50"
          />
        </div>
      }

      <div class="flex flex-wrap items-center gap-2">
        @for (action of allowedTransitions(); track action.to + ':' + (action.kind ?? 'transition')) {
          @if (action.kind === 'reconcile') {
            <button
              type="button"
              (click)="reconcilePayment()"
              [disabled]="isBusy()"
              data-testid="reconcile-payment-btn"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {{ action.label }}
            </button>
          } @else if (action.danger) {
            <button
              type="button"
              (click)="onDangerousAction(action)"
              [disabled]="isBusy()"
              [attr.data-testid]="'order-action-' + action.to"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
              {{ action.label }}
            </button>
          } @else {
            <button
              type="button"
              (click)="action.to === 'DELIVERED' ? markDelivered() : executeTransition(action.to)"
              [disabled]="isBusy()"
              [attr.data-testid]="'order-action-' + action.to"
              [class]="
                action.to === 'DELIVERED'
                  ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer'
                  : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-neutral-800 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer'
              "
            >
              {{ action.label }}
            </button>
          }
        }

        @if (order().status === 'DELIVERED') {
          <span class="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
            <svg class="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
            Delivered
          </span>
        }

        @if (order().status === 'CANCELLED') {
          <span class="inline-flex items-center gap-1 text-xs text-neutral-500">
            Order Cancelled
          </span>
        }

        @if (order().status === 'REFUNDED') {
          <span class="inline-flex items-center gap-1 text-xs text-neutral-500 font-medium">
            Order Refunded
          </span>
        }

        @if (isBusy()) {
          <span class="inline-flex items-center text-xs text-neutral-500 animate-pulse" data-testid="order-action-busy">
            Updating...
          </span>
        }
      </div>

      @if (isCodOrder() && isPreDeliveryCodRefundRestricted()) {
        <p class="text-[11px] text-neutral-500" data-testid="cod-refund-policy-note">
          Cash on delivery orders cannot be refunded before delivery. Cancel the order instead.
        </p>
      }
    </div>
  `,
})
export class OrderActionsComponent {
  private readonly api = inject(OrdersApi);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  readonly order = input.required<OrderDetail>();
  /** `null` until the customer starts a payment; there is nothing to check before that. */
  readonly payment = input<AdminPaymentDetail | null>(null);
  readonly orderUpdated = output<OrderDetail>();


  readonly actionNote = signal<string>('');
  readonly actionError = signal<string | null>(null);

  protected readonly isCodOrder = computed(() =>
    isCashOnDelivery(this.order().paymentMethod),
  );

  protected readonly isPreDeliveryCodRefundRestricted = computed(() => {
    const status = this.order().status;
    return status === 'PAID' || status === 'PROCESSING' || status === 'READY_FOR_PICKUP';
  });

  protected readonly allowedTransitions = computed<OrderTransitionAction[]>(() =>
    getAllowedOrderTransitions(this.order().status, this.order().paymentMethod).filter(
      (a) => a.kind !== 'reconcile' || this.payment() !== null,
    ),
  );

  protected readonly hasTransitionActions = computed<boolean>(() =>
    this.allowedTransitions().some((a) => a.kind !== 'reconcile'),
  );

  protected readonly transitionMutation = injectMutation(() => ({
    mutationFn: (v: { order: OrderDetail; to: OrderStatus; note?: string }) =>
      v.to === 'DELIVERED'
        ? this.api.markDelivered(v.order, v.note)
        : this.api.transition(v.order.orderId, v.to, v.note),
    onSuccess: (updated) => {
      this.actionError.set(null);
      this.actionNote.set('');

      this.orderUpdated.emit(updated);
      this.toast.success(`Order #${updated.orderNumber} status updated to ${updated.status}.`);
    },
    onError: (err: unknown) => {
      const apiErr = normalizeApiError(err);
      this.actionError.set(apiErr.message);
      this.toast.error(apiErr.message);
    },
    // Also after a failure: a half-finished delivery must show its true status.
    onSettled: (_updated, _err, v) => this.invalidateOrderCaches(v.order.orderId),
  }));

  protected readonly reconcileMutation = injectMutation(() => ({
    mutationFn: (orderId: string) => this.api.reconcilePayment(orderId),
    onSuccess: (payment) => {
      this.actionError.set(null);
      if (payment.paymentStatus === 'PAID') {
        this.toast.success('Payment confirmed');
      } else if (payment.paymentStatus === 'PENDING') {
        this.toast.info('No payment found yet');
      } else {
        this.toast.info(`Payment is ${payment.paymentStatus}`);
      }
    },
    onError: (err: unknown) => {
      const { message } = normalizeApiError(err);
      this.actionError.set(message);
      this.toast.error(message);
    },
    onSettled: (_payment, _err, orderId) => this.invalidateOrderCaches(orderId),
  }));

  protected readonly isBusy = computed(
    () => this.transitionMutation.isPending() || this.reconcileMutation.isPending(),
  );

  async executeTransition(to: OrderStatus, order = this.order()): Promise<void> {
    if (this.isBusy()) return;
    this.actionError.set(null);
    try {
      await this.transitionMutation.mutateAsync({
        order,
        to,
        note: this.actionNote(),
      });
    } catch {
      // Handled in mutation onError
    }
  }

  async markDelivered(): Promise<void> {
    if (this.isBusy()) return;
    let order = this.order();
    if (this.isCodOrder()) {
      // The customer may have paid the old QR since this drawer opened.
      try {
        order = await this.api.getById(order.orderId);
      } catch (err: unknown) {
        const { message } = normalizeApiError(err);
        this.actionError.set(message);
        this.toast.error(message);
        return;
      }
      this.orderUpdated.emit(order);
    }
    if (isCashOnDelivery(order.paymentMethod)) {
      const collected = await this.confirmDialog.open({
        title: 'Mark delivered',
        message: `Did you collect ${formatOrderCurrency(order.totalAmount, order.currency)} in cash?`,
        confirmText: 'Yes, cash collected',
        cancelText: 'Not yet',
      });
      if (!collected) return;
    }
    await this.executeTransition('DELIVERED', order);
  }

  async reconcilePayment(): Promise<void> {
    if (this.isBusy()) return;
    this.actionError.set(null);
    try {
      await this.reconcileMutation.mutateAsync(this.order().orderId);
    } catch {
      // Handled in mutation onError
    }
  }

  async onDangerousAction(action: OrderTransitionAction): Promise<void> {
    if (this.isBusy()) return;

    const isRefund = action.to === 'REFUNDED';
    const orderNumber = this.order().orderNumber;
    const title = isRefund ? `Refund order ${orderNumber}` : 'Cancel Order';
    const message = isRefund
      ? 'This records the refund and updates the order. It does not send money; pay the customer separately.'
      : `Cancel order ${orderNumber}? This releases active inventory reservations (or restocks unshipped COD items) and releases promotion usage.`;
    const confirmText = isRefund ? 'Record refund' : 'Cancel Order';

    const confirmed = await this.confirmDialog.open({
      title,
      message,
      confirmText,
      cancelText: 'Keep Order',
      danger: true,
    });

    if (!confirmed) return;

    this.actionError.set(null);
    try {
      await this.transitionMutation.mutateAsync({
        order: this.order(),
        to: action.to,
        note: this.actionNote(),
      });
    } catch {
      // Handled in mutation onError
    }
  }

  private invalidateOrderCaches(orderId: string): void {
    void this.qc.invalidateQueries({ queryKey: ['orders'] });
    void this.qc.invalidateQueries({ queryKey: ['orders', orderId] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'payments'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'orders', 'recent'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics'] });
  }
}
