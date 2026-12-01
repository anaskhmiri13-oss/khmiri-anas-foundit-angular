import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { clearToken } from '../../../../core/token-storage';
import {
  API_URL,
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
        pageSize: 50,
      });
    fixture.detectChanges();

    return fixture;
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
      pageSize: 50,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-report-card').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('1 résultat(s)');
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
