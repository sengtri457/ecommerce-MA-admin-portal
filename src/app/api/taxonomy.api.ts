import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Department, Category, Subcategory } from '../models/taxonomy';

@Injectable({ providedIn: 'root' })
export class TaxonomyApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/taxonomy`;

  getTree(): Promise<Department[]> {
    return firstValueFrom(this.http.get<Department[]>(`${this.baseUrl}/tree`));
  }

  createCategory(deptId: string, name: string): Promise<Category> {
    return firstValueFrom(
      this.http.post<Category>(`${this.baseUrl}/categories`, { deptId, name })
    );
  }

  createSubcategory(catId: string, name: string): Promise<Subcategory> {
    return firstValueFrom(
      this.http.post<Subcategory>(`${this.baseUrl}/subcategories`, { catId, name })
    );
  }
}
