import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, shareReplay, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Category } from '../shared/models/category.model';

interface CategoryListResponse {
  items: Category[];
}

@Injectable({ providedIn: 'root' })
export class CategoriesService {
  private readonly http = inject(HttpClient);
  private readonly categoriesState = signal<Category[]>([]);

  readonly categories = this.categoriesState.asReadonly();

  private readonly load$ = this.http
    .get<CategoryListResponse>(`${environment.apiUrl}/categories`)
    .pipe(
      map((response) => response.items),
      tap((items) => this.categoriesState.set(items)),
      shareReplay({ bufferSize: 1, refCount: false })
    );

  load(): Observable<Category[]> {
    return this.load$;
  }

  nameFor(id: string): string {
    return this.categoriesState().find((category) => category.id === id)?.name ?? 'Catégorie';
  }
}
