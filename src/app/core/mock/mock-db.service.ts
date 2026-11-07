import { Injectable } from '@angular/core';
import { Order, OrderStatus } from '../../models/order';
import { Courier, CourierSuggestion } from '../../models/courier';
import { PagedResponse } from '../../models/pagination';
import { INITIAL_MOCK_ORDERS } from './data/mock-orders';
import { INITIAL_MOCK_COURIERS } from './data/mock-couriers';

@Injectable({
  providedIn: 'root',
})
export class MockDbService {
  private orders: Order[] = JSON.parse(JSON.stringify(INITIAL_MOCK_ORDERS));
  private couriers: Courier[] = JSON.parse(JSON.stringify(INITIAL_MOCK_COURIERS));

  getOrders(params: {
    status?: string | null;
    page?: number;
    size?: number;
    search?: string | null;
  }): PagedResponse<Order> {
    const page = params.page ?? 0;
    const size = params.size ?? 10;
    const search = params.search?.trim().toLowerCase();
    const status = params.status;

    let filtered = [...this.orders];

    if (status && status !== 'ALL') {
      filtered = filtered.filter((o) => o.status === status);
    }

    if (search) {
      filtered = filtered.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(search) ||
          o.customerName.toLowerCase().includes(search) ||
          o.customerPhone.toLowerCase().includes(search) ||
          o.deliveryAddress.toLowerCase().includes(search)
      );
    }

    // Sort descending by createdAt
    filtered.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 1;
    const startIndex = page * size;
    const content = filtered.slice(startIndex, startIndex + size);

    return {
      content,
      totalElements,
      totalPages,
      size,
      number: page,
    };
  }

  getOrderById(id: string): Order | undefined {
    return this.orders.find((o) => o.id === id);
  }

  transitionOrder(id: string, to: OrderStatus): Order {
    const orderIndex = this.orders.findIndex((o) => o.id === id);
    if (orderIndex === -1) {
      throw new Error(`Order not found: ${id}`);
    }

    const order = this.orders[orderIndex];
    const updated: Order = {
      ...order,
      status: to,
      updatedAt: new Date().toISOString(),
    };

    this.orders[orderIndex] = updated;
    return updated;
  }

  getCourierSuggestions(orderId: string): CourierSuggestion[] {
    const order = this.getOrderById(orderId);
    if (!order) {
      throw new Error(`Order not found: ${orderId}`);
    }

    // Active couriers sorted by simulated proximity
    const active = this.couriers.filter((c) => c.activeShift);
    return active.map((c, index) => ({
      ...c,
      distanceKm: parseFloat(((index + 1) * 1.35).toFixed(1)),
      estimatedArrivalMinutes: (index + 1) * 6,
    }));
  }

  assignCourier(orderId: string, courierId: string): Order {
    const orderIndex = this.orders.findIndex((o) => o.id === orderId);
    if (orderIndex === -1) {
      throw new Error(`Order not found: ${orderId}`);
    }

    const courier = this.couriers.find((c) => c.id === courierId);
    if (!courier) {
      throw new Error(`Courier not found: ${courierId}`);
    }

    const updated: Order = {
      ...this.orders[orderIndex],
      courierId,
      status: 'DISPATCHED',
      updatedAt: new Date().toISOString(),
    };

    this.orders[orderIndex] = updated;
    return updated;
  }

  getCouriers(): Courier[] {
    return [...this.couriers];
  }

  reset(): void {
    this.orders = JSON.parse(JSON.stringify(INITIAL_MOCK_ORDERS));
    this.couriers = JSON.parse(JSON.stringify(INITIAL_MOCK_COURIERS));
  }
}
