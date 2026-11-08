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
import { Router, RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import {
  Order,
  ORDER_TRANSITIONS,
  OrderStatus,
  OrderTransitionAction,
} from '../../models/order';
import { CourierSuggestion } from '../../models/courier';
import { OrdersApi } from '../../api/orders.api';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-order-actions',
  standalone: true,
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center gap-2">
      <!-- Standard Action Buttons from ORDER_TRANSITIONS -->
      @for (action of allowedTransitions(); track action.to) {
        @if (action.to === 'DISPATCHED') {
          <!-- Assign Courier Trigger -->
          <button
            type="button"
            (click)="openCourierPicker()"
            [disabled]="isBusy()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            {{ action.label }}
          </button>
        } @else if (action.danger) {
          <!-- Destructive Action Button (Cancel / Refund) -->
          <button
            type="button"
            (click)="onDangerousAction(action)"
            [disabled]="isBusy()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
            {{ action.label }}
          </button>
        } @else {
          <!-- Standard State Progression Button -->
          <button
            type="button"
            (click)="executeTransition(action.to)"
            [disabled]="isBusy()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-neutral-800 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 disabled:opacity-50 transition-colors cursor-pointer"
          >
            @if (action.to === 'PAID') {
              <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            } @else if (action.to === 'READY_FOR_PICKUP') {
              <svg class="w-3.5 h-3.5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
              </svg>
            } @else if (action.to === 'OUT_FOR_DELIVERY') {
              <svg class="w-3.5 h-3.5 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            } @else if (action.to === 'DELIVERED') {
              <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            } @else {
              <svg class="w-3.5 h-3.5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            }
            {{ action.label }}
          </button>
        }
      }

      <!-- Dispatched or Out for Delivery: Open Live Tracker Link -->
      @if (order().status === 'DISPATCHED' || order().status === 'OUT_FOR_DELIVERY') {
        <a
          [routerLink]="['/dispatch']"
          [queryParams]="{ orderId: order().id }"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Open Live Tracker
        </a>
      }

      <!-- Delivered / Completed -->
      @if (order().status === 'DELIVERED') {
        <span class="inline-flex items-center gap-1 text-xs text-neutral-500 font-medium">
          <svg class="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
          Delivered
        </span>
      }

      <!-- Cancelled -->
      @if (order().status === 'CANCELLED') {
        <span class="inline-flex items-center gap-1 text-xs text-neutral-400">
          Order Cancelled
        </span>
      }

      <!-- Refunded -->
      @if (order().status === 'REFUNDED') {
        <span class="inline-flex items-center gap-1 text-xs text-neutral-500 font-medium">
          <svg class="w-4 h-4 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 15v-1a4 4 0 00-4-4H4m0 0l3-3m-3 3l3 3m5 6h4a2 2 0 002-2V7a2 2 0 00-2-2H9a2 2 0 00-2 2v2" />
          </svg>
          Order Refunded
        </span>
      }

      <!-- Loading Indicator -->
      @if (isBusy()) {
        <span class="inline-flex items-center text-xs text-neutral-500 animate-pulse">
          Updating...
        </span>
      }
    </div>

    <!-- Modal / Sheet for Courier Assignment -->
    @if (showCourierPicker()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="courier-modal-title"
      >
        <div class="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-neutral-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div class="px-6 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/70">
            <div>
              <h3 id="courier-modal-title" class="text-base font-semibold text-neutral-900">Assign Courier</h3>
              <p class="text-xs text-neutral-500 mt-0.5">Order {{ order().orderNumber }} &bull; {{ order().deliveryAddress }}</p>
            </div>
            <button
              type="button"
              (click)="closeCourierPicker()"
              class="text-neutral-400 hover:text-neutral-600 p-1 rounded-lg transition-colors cursor-pointer"
              aria-label="Close"
            >
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div class="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
            @if (loadingSuggestions()) {
              <div class="space-y-3 py-4">
                <div class="h-14 bg-neutral-100 rounded-xl animate-pulse"></div>
                <div class="h-14 bg-neutral-100 rounded-xl animate-pulse"></div>
              </div>
            } @else if (suggestions().length === 0) {
              <div class="py-8 text-center text-neutral-500 text-sm">
                No active couriers available right now.
              </div>
            } @else {
              <div class="text-xs font-medium text-neutral-500 uppercase tracking-wider">
                Closest Suggested Couriers (Backend Dispatched)
              </div>
              <div class="space-y-2">
                @for (c of suggestions(); track c.id) {
                  <div
                    class="p-3 border rounded-xl flex items-center justify-between gap-3 transition-colors hover:border-neutral-400"
                    [class.border-neutral-900]="selectedCourierId() === c.id"
                    [class.bg-neutral-50]="selectedCourierId() === c.id"
                    [class.border-neutral-200]="selectedCourierId() !== c.id"
                    (click)="selectedCourierId.set(c.id)"
                    role="button"
                    tabindex="0"
                  >
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center font-semibold text-neutral-800 text-xs">
                        @if (c.vehicleType === 'SCOOTER') {
                          🛵
                        } @else {
                          🚐
                        }
                      </div>
                      <div>
                        <div class="flex items-center gap-2">
                          <span class="font-medium text-sm text-neutral-900">{{ c.name }}</span>
                          <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 border border-neutral-200">
                            {{ c.plateNumber }}
                          </span>
                        </div>
                        <div class="text-xs text-neutral-500 flex items-center gap-2 mt-0.5">
                          <span>{{ c.phone }}</span>
                          <span>&bull;</span>
                          <span class="font-medium text-neutral-700">{{ c.distanceKm }} km away</span>
                          <span>&bull;</span>
                          <span class="text-emerald-600">~{{ c.estimatedArrivalMinutes }}m ETA</span>
                        </div>
                      </div>
                    </div>

                    <div class="flex items-center">
                      <input
                        type="radio"
                        name="courierSelection"
                        [checked]="selectedCourierId() === c.id"
                        (change)="selectedCourierId.set(c.id)"
                        class="w-4 h-4 text-neutral-900 focus:ring-neutral-900"
                      />
                    </div>
                  </div>
                }
              </div>
            }
          </div>

          <div class="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-end gap-3">
            <button
              type="button"
              (click)="closeCourierPicker()"
              class="px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-200 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              (click)="confirmCourierAssignment()"
              [disabled]="!selectedCourierId() || isAssigning()"
              class="px-4 py-2 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer shadow-xs"
            >
              Assign & Dispatch
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class OrderActionsComponent {
  private readonly api = inject(OrdersApi);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly qc = injectQueryClient();
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly order = input.required<Order>();
  readonly statusChanged = output<{ id: string; status: OrderStatus }>();

  protected readonly allowedTransitions = computed(() => {
    return ORDER_TRANSITIONS[this.order().status] ?? [];
  });

  // Courier Picker State
  protected readonly showCourierPicker = signal<boolean>(false);
  protected readonly loadingSuggestions = signal<boolean>(false);
  protected readonly suggestions = signal<CourierSuggestion[]>([]);
  protected readonly selectedCourierId = signal<string | null>(null);
  protected readonly isAssigning = signal<boolean>(false);

  // TanStack Query Mutation for status transition
  protected readonly transitionMutation = injectMutation(() => ({
    mutationFn: (v: { id: string; to: OrderStatus }) => this.api.transition(v.id, v.to),
    onSuccess: (updated) => {
      this.qc.invalidateQueries({ queryKey: ['orders'] });
      this.statusChanged.emit({ id: updated.id, status: updated.status });
      this.toast.success(`Order #${this.order().orderNumber} status changed to ${updated.status}`);
    },
    onError: (err: any) => {
      this.toast.error(err?.message || 'Failed to update order status');
    },
  }));

  // TanStack Query Mutation for courier assignment
  protected readonly assignMutation = injectMutation(() => ({
    mutationFn: (v: { orderId: string; courierId: string }) =>
      this.api.assignCourier(v.orderId, v.courierId),
    onSuccess: (updated) => {
      this.qc.invalidateQueries({ queryKey: ['orders'] });
      this.statusChanged.emit({ id: updated.id, status: updated.status });
      this.toast.success(`Courier assigned to Order #${this.order().orderNumber}`);
      this.closeCourierPicker();
    },
    onError: (err: any) => {
      this.toast.error(err?.message || 'Failed to assign courier');
    },
  }));

  protected readonly isBusy = computed(() => {
    return this.transitionMutation.isPending() || this.assignMutation.isPending();
  });

  async executeTransition(to: OrderStatus): Promise<void> {
    if (this.isBusy()) return;
    try {
      await this.transitionMutation.mutateAsync({ id: this.order().id, to });
    } catch {
      // Handled by query cache / error toast
    }
  }

  async onDangerousAction(action: OrderTransitionAction): Promise<void> {
    if (this.isBusy()) return;

    const isRefund = action.to === 'REFUNDED';
    const title = isRefund ? 'Issue Refund' : 'Cancel Order';
    const message = isRefund
      ? `Are you sure you want to process a refund for order ${this.order().orderNumber}? This will mark the order as refunded.`
      : `Are you sure you want to cancel order ${this.order().orderNumber}? This will mark the order as cancelled and remove it from active processing.`;
    const confirmText = isRefund ? 'Issue Refund' : 'Cancel Order';

    const confirmed = await this.confirmDialog.open({
      title,
      message,
      confirmText,
      cancelText: 'Keep Order',
      danger: true,
    });

    if (confirmed) {
      try {
        await this.transitionMutation.mutateAsync({ id: this.order().id, to: action.to });
      } catch {
        // Handled by query cache / error toast
      }
    }
  }

  // Backwards compatibility alias for existing callers/tests
  async onCancelClicked(): Promise<void> {
    return this.onDangerousAction({ label: 'Cancel Order', to: 'CANCELLED', danger: true });
  }

  async openCourierPicker(): Promise<void> {
    this.showCourierPicker.set(true);
    this.loadingSuggestions.set(true);
    try {
      const list = await this.api.getCourierSuggestions(this.order().id);
      this.suggestions.set(list);
      if (list.length > 0) {
        this.selectedCourierId.set(list[0].id);
      }
    } catch {
      this.suggestions.set([]);
    } finally {
      this.loadingSuggestions.set(false);
    }
  }

  closeCourierPicker(): void {
    this.showCourierPicker.set(false);
    this.selectedCourierId.set(null);
  }

  async confirmCourierAssignment(): Promise<void> {
    const courierId = this.selectedCourierId();
    if (!courierId) return;

    try {
      await this.assignMutation.mutateAsync({
        orderId: this.order().id,
        courierId,
      });
    } catch {
      // Handled by query cache / error toast
    }
  }
}
