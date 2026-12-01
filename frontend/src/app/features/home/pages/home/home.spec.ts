import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import {
  API_URL,
  flushCategories,
  provideApiTesting,
  sampleReport,
} from '../../../../../testing/api-testing';
import { clearToken } from '../../../../core/token-storage';
import { Home } from './home';

describe('Home', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    clearToken();
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function createFixture() {
    const fixture = TestBed.createComponent(Home);

    flushCategories(http);
    const request = http.expectOne(
      (req) => req.url === `${API_URL}/reports`
    );
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('3');
    request.flush({
      items: [
        sampleReport({ id: 'report-1', title: 'iPhone 14 Pro noir' }),
        sampleReport({ id: 'report-2', title: 'Portefeuille marron' }),
        sampleReport({ id: 'report-3', title: 'Carte étudiant' }),
      ],
      total: 8,
      page: 1,
      pageSize: 3,
    });
    fixture.detectChanges();

    return fixture;
  }

  it('renders the three most recent reports from the API', async () => {
    const fixture = createFixture();
    await fixture.whenStable();
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('app-report-card');
    expect(cards.length).toBe(3);
    expect(cards[0].textContent).toContain('iPhone 14 Pro noir');
  });

  it('navigates to the detail page when a report card is clicked', async () => {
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

  it('passes the search query to the search page', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = createFixture();
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector(
      'input[type="search"]'
    ) as HTMLInputElement;
    input.value = 'portefeuille';
    input.dispatchEvent(new Event('input'));

    (fixture.nativeElement as HTMLElement).querySelector('form')?.dispatchEvent(
      new Event('submit')
    );

    expect(navigateSpy).toHaveBeenCalledWith(['/search'], {
      queryParams: { q: 'portefeuille', categoryId: null },
    });
  });
});
