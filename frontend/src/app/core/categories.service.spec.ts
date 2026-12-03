import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_URL, provideApiTesting } from '../../testing/api-testing';
import { Category } from '../shared/models/category.model';
import { CategoriesService } from './categories.service';

const category: Category = {
  id: 'cat-1', name: 'Électronique', description: 'Appareils',
  isActive: true, createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const inactiveCategory: Category = { ...category, id: 'cat-inactive', name: 'Livres', isActive: false };

describe('CategoriesService', () => {
  let http: HttpTestingController;
  let service: CategoriesService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...provideApiTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(CategoriesService);
  });

  afterEach(() => http.verify());

  it('loads categories with GET and synchronizes the signal', async () => {
    const result = firstValueFrom(service.load());
    http.expectOne(`${API_URL}/categories`).flush({ items: [category] });
    await expect(result).resolves.toEqual([category]);
    expect(service.categories()).toEqual([category]);
  });

  it('loads every category for administrators and synchronizes the signal', async () => {
    const result = firstValueFrom(service.loadAllForAdmin());
    const request = http.expectOne(`${API_URL}/categories/admin`);
    expect(request.request.method).toBe('GET');
    request.flush({ items: [category, inactiveCategory] });
    await expect(result).resolves.toEqual([category, inactiveCategory]);
    expect(service.categories()).toEqual(
      expect.arrayContaining([category, inactiveCategory])
    );
  });

  it('refreshes public data without removing admin-loaded inactive categories', async () => {
    const all = firstValueFrom(service.loadAllForAdmin());
    http.expectOne(`${API_URL}/categories/admin`).flush({ items: [category, inactiveCategory] });
    await all;

    const active = firstValueFrom(service.load());
    http.expectOne(`${API_URL}/categories`).flush({ items: [category] });
    await expect(active).resolves.toEqual([category]);
    expect(service.categories()).toEqual(
      expect.arrayContaining([category, inactiveCategory])
    );
  });

  it('creates a category with POST and appends it to the signal', async () => {
    const result = firstValueFrom(service.create({ name: category.name }));
    const request = http.expectOne(`${API_URL}/categories`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: category.name });
    request.flush({ category });
    await expect(result).resolves.toEqual(category);
    expect(service.categories()).toEqual([category]);
  });

  it('updates a category with PATCH and replaces it in the signal', async () => {
    const initial = firstValueFrom(service.load());
    http.expectOne(`${API_URL}/categories`).flush({ items: [category] });
    await initial;
    const changed = { ...category, isActive: false };
    const result = firstValueFrom(service.update(category.id, { isActive: false }));
    const request = http.expectOne(`${API_URL}/categories/${category.id}`);
    expect(request.request.method).toBe('PATCH');
    request.flush({ category: changed });
    await expect(result).resolves.toEqual(changed);
    expect(service.categories()).toEqual([changed]);
    const active = firstValueFrom(service.load());
    http.expectOne(`${API_URL}/categories`).flush({ items: [] });
    await expect(active).resolves.toEqual([]);
    expect(service.categories()).toEqual([changed]);
  });

  it('deletes a category with DELETE and removes it from the signal', async () => {
    const initial = firstValueFrom(service.load());
    http.expectOne(`${API_URL}/categories`).flush({ items: [category] });
    await initial;
    const result = firstValueFrom(service.delete(category.id));
    const request = http.expectOne(`${API_URL}/categories/${category.id}`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await expect(result).resolves.toBeNull();
    expect(service.categories()).toEqual([]);
  });
});
