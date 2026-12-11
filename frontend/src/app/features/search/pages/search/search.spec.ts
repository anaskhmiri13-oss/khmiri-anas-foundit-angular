import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { clearToken } from '../../../../core/token-storage';
import {
  API_URL,
  TEST_CATEGORY,
  flushCategories,
  provideApiTesting,
  sampleReport,
} from '../../../../../testing/api-testing';
import { Search } from './search';

describe('Search', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    clearToken();
    await TestBed.configureTestingModule({
      imports: [Search],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function createFixture() {
    const fixture = TestBed.createComponent(Search);

    flushCategories(http);
    http
      .expectOne((req) => req.url === `${API_URL}/reports`)
      .flush({
        items: [
          sampleReport({ id: 'report-1' }),
          sampleReport({ id: 'report-2', title: 'Portefeuille marron', type: 'LOST' }),
        ],
        total: 2,
        page: 1,
        pageSize: 12,
      });
    fixture.detectChanges();

    return fixture;
  }

  function flushFilteredReports(expectedParams: Record<string, string>): void {
    const request = http.expectOne((req) => req.url === `${API_URL}/reports`);
    for (const [key, value] of Object.entries(expectedParams)) {
      expect(request.request.params.get(key)).toBe(value);
    }
    request.flush({ items: [], total: 0, page: 1, pageSize: 12 });
  }

  it('shows the reports returned by the API', async () => {
    const fixture = createFixture();
    await fixture.whenStable();
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('app-report-card');
    expect(cards.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('2 résultat(s)');
  });

  it('requests filtered reports when the keyword changes', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = createFixture();
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector(
      'input[type="search"]'
    ) as HTMLInputElement;
    input.value = 'iphone';
    input.dispatchEvent(new Event('input'));

    const request = http.expectOne(
      (req) => req.url === `${API_URL}/reports`
    );
    expect(request.request.params.get('q')).toBe('iphone');
    request.flush({
      items: [sampleReport({ id: 'report-1' })],
      total: 1,
      page: 1,
      pageSize: 12,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-report-card').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('1 résultat(s)');
  });

  it('sends the type filter to the API', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = createFixture();
    await fixture.whenStable();

    const select = fixture.nativeElement.querySelector(
      '#report-type'
    ) as HTMLSelectElement;
    select.value = 'LOST';
    select.dispatchEvent(new Event('change'));

    flushFilteredReports({ type: 'LOST' });
    expect(fixture.componentInstance.selectedType()).toBe('LOST');
  });

  it('sends the category filter to the API', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = createFixture();
    await fixture.whenStable();

    const select = fixture.nativeElement.querySelector(
      '#report-category'
    ) as HTMLSelectElement;
    select.value = TEST_CATEGORY.id;
    select.dispatchEvent(new Event('change'));

    flushFilteredReports({ categoryId: TEST_CATEGORY.id });
    expect(fixture.componentInstance.selectedCategory()).toBe(TEST_CATEGORY.id);
  });

  it('sends the country filter to the API', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = createFixture();
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector(
      '#report-country'
    ) as HTMLInputElement;
    input.value = 'Tunisie';
    input.dispatchEvent(new Event('input'));

    flushFilteredReports({ country: 'Tunisie' });
    expect(fixture.componentInstance.selectedCountry()).toBe('Tunisie');
  });

  it('sends the city filter to the API', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = createFixture();
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector(
      '#report-city'
    ) as HTMLInputElement;
    input.value = 'Tunis';
    input.dispatchEvent(new Event('input'));

    flushFilteredReports({ city: 'Tunis' });
    expect(fixture.componentInstance.selectedCity()).toBe('Tunis');
  });

  it('clears every filter on reset', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = createFixture();
    await fixture.whenStable();

    fixture.componentInstance.searchQuery.set('iphone');
    fixture.componentInstance.selectedType.set('LOST');
    fixture.componentInstance.selectedCategory.set(TEST_CATEGORY.id);
    fixture.componentInstance.selectedCountry.set('Tunisie');
    fixture.componentInstance.selectedCity.set('Tunis');

    const button = fixture.nativeElement.querySelector(
      '.search-panel__reset'
    ) as HTMLButtonElement;
    button.click();

    const request = http.expectOne((req) => req.url === `${API_URL}/reports`);
    expect(request.request.params.get('q')).toBeNull();
    expect(request.request.params.get('type')).toBeNull();
    expect(request.request.params.get('categoryId')).toBeNull();
    expect(request.request.params.get('country')).toBeNull();
    expect(request.request.params.get('city')).toBeNull();
    request.flush({ items: [], total: 0, page: 1, pageSize: 12 });

    expect(fixture.componentInstance.searchQuery()).toBe('');
    expect(fixture.componentInstance.selectedType()).toBe('ALL');
    expect(fixture.componentInstance.selectedCategory()).toBe('ALL');
    expect(fixture.componentInstance.selectedCountry()).toBe('');
    expect(fixture.componentInstance.selectedCity()).toBe('');
  });

  it('navigates to the report detail when details are requested', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = createFixture();
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector(
      'app-report-card button'
    ) as HTMLButtonElement;
    button.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/reports', 'report-1']);
  });
});
