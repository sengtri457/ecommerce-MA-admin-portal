import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Courier, VehicleType } from '../models/courier';
import { PagedResponse } from '../models/pagination';

export interface CourierListParams {
  page?: number;
  size?: number;
  search?: string | null;
  shift?: 'ON' | 'OFF' | 'ALL';
  vehicleType?: VehicleType | 'ALL';
}

@Injectable({
  providedIn: 'root',
})
export class CouriersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/couriers`;

  list(params?: CourierListParams): Promise<PagedResponse<Courier>> {
    let httpParams = new HttpParams();

    if (params?.page !== undefined) {
      httpParams = httpParams.set('page', params.page.toString());
    }
    if (params?.size !== undefined) {
      httpParams = httpParams.set('size', params.size.toString());
    }
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }
    if (params?.shift && params.shift !== 'ALL') {
      httpParams = httpParams.set('shift', params.shift);
    }
    if (params?.vehicleType && params.vehicleType !== 'ALL') {
      httpParams = httpParams.set('vehicleType', params.vehicleType);
    }

    return firstValueFrom(
      this.http.get<PagedResponse<Courier>>(this.baseUrl, { params: httpParams })
    );
  }

  toggleShift(id: string, activeShift: boolean): Promise<Courier> {
    return firstValueFrom(
      this.http.patch<Courier>(`${this.baseUrl}/${id}/shift`, { activeShift })
    );
  }

  create(payload: {
    name: string;
    phone: string;
    vehicleType: VehicleType;
    plateNumber: string;
  }): Promise<Courier> {
    return firstValueFrom(
      this.http.post<Courier>(this.baseUrl, payload)
    );
  }
}
