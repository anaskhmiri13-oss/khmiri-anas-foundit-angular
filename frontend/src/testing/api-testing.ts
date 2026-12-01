import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { PublicUser } from '../app/shared/models/auth.model';
import { Category } from '../app/shared/models/category.model';
import { Report } from '../app/shared/models/report.model';
import { environment } from '../environments/environment';

export const API_URL = environment.apiUrl;

export function provideApiTesting() {
  return [provideHttpClient(), provideHttpClientTesting()];
}

export const TEST_CATEGORY: Category = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Électronique',
  description: 'Téléphones et accessoires',
  isActive: true,
  createdAt: '2026-11-30T00:00:00.000Z',
  updatedAt: '2026-11-30T00:00:00.000Z',
};

export const TEST_USER: PublicUser = {
  id: '33333333-3333-4333-8333-333333333333',
  fullName: 'Anas Khmiri',
  email: 'anas@example.com',
  phone: null,
  role: 'MEMBER',
  accountStatus: 'ACTIVE',
  createdAt: '2026-11-30T00:00:00.000Z',
};

export function sampleReport(overrides: Partial<Report> = {}): Report {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'iPhone 14 Pro noir',
    description: 'Téléphone retrouvé près de la bibliothèque universitaire.',
    type: 'FOUND',
    country: 'Tunisie',
    city: 'Tunis',
    locationDetails: 'El Manar',
    itemDate: '2026-11-28T00:00:00.000Z',
    imageUrl: null,
    moderationStatus: 'APPROVED',
    resolutionStatus: 'OPEN',
    categoryId: TEST_CATEGORY.id,
    createdAt: '2026-11-29T00:00:00.000Z',
    updatedAt: '2026-11-29T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

export function flushCategories(
  http: HttpTestingController,
  items: Category[] = [TEST_CATEGORY]
): void {
  http.expectOne(`${API_URL}/categories`).flush({ items });
}
