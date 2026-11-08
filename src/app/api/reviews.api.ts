import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { ProductReview, ReviewStatus } from '../models/review';

@Injectable({ providedIn: 'root' })
export class ReviewsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/reviews`;

  list(status?: ReviewStatus | 'ALL'): Promise<ProductReview[]> {
    const params: Record<string, string> = {};
    if (status && status !== 'ALL') {
      params['status'] = status;
    }
    return firstValueFrom(this.http.get<ProductReview[]>(this.baseUrl, { params }));
  }

  moderate(id: string, status: ReviewStatus): Promise<ProductReview> {
    return firstValueFrom(
      this.http.patch<ProductReview>(`${this.baseUrl}/${id}/status`, { status })
    );
  }
}
