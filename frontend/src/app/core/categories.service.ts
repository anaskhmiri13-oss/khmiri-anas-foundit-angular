import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Category } from '../shared/models/category.model';

interface CategoryListResponse {
  items: Category[];
}

export interface CategoryCreatePayload {
  name: string;
  description?: string;
}

export interface CategoryUpdatePayload {
  name?: string;
  description?: string;
  isActive?: boolean;
}

interface CategoryResponse {
  category: Category;
}

@Injectable({ providedIn: 'root' })
export class CategoriesService {
  private readonly http = inject(HttpClient);
  private readonly categoriesState = signal<Category[]>([]);

  readonly categories = this.categoriesState.asReadonly();

  load(): Observable<Category[]> {
    return this.http.get<CategoryListResponse>(`${environment.apiUrl}/categories`).pipe(
      map((response) => response.items),
      tap((activeItems) =>
        this.categoriesState.update((current) => [
          ...current.filter((category) => !category.isActive),
          ...activeItems,
        ])
      )
    );
  }

  loadAllForAdmin(): Observable<Category[]> {
    return this.http
      .get<CategoryListResponse>(`${environment.apiUrl}/categories/admin`)
      .pipe(
        map((response) => response.items),
        tap((items) => this.categoriesState.set(items))
      );
  }

  create(payload: CategoryCreatePayload): Observable<Category> {
    return this.http
      .post<CategoryResponse>(`${environment.apiUrl}/categories`, payload)
      .pipe(
        map(({ category }) => category),
        tap((category) => this.upsert(category))
      );
  }

  update(id: string, payload: CategoryUpdatePayload): Observable<Category> {
    return this.http
      .patch<CategoryResponse>(`${environment.apiUrl}/categories/${id}`, payload)
      .pipe(
        map(({ category }) => category),
        tap((category) => this.upsert(category))
      );
  }

  delete(id: string): Observable<void> {
    return this.http
      .delete<void>(`${environment.apiUrl}/categories/${id}`)
      .pipe(
        tap(() =>
          this.categoriesState.update((items) =>
            items.filter((category) => category.id !== id)
          )
        )
      );
  }

  private upsert(category: Category): void {
    this.categoriesState.update((items) => {
      const index = items.findIndex((item) => item.id === category.id);
      if (index === -1) return [...items, category];
      return items.map((item) => (item.id === category.id ? category : item));
    });
  }

  nameFor(id: string): string {
    return this.categoriesState().find((category) => category.id === id)?.name ?? 'Catégorie';
  }
}
