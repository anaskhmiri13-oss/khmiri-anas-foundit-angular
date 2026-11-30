import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Home } from './home';

describe('Home', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders the three most recent reports', async () => {
    const fixture = TestBed.createComponent(Home);
    await fixture.whenStable();

    const cards = fixture.nativeElement.querySelectorAll('app-report-card');
    expect(cards.length).toBe(3);
  });

  it('navigates to the detail page when a report card is clicked', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(Home);
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector(
      'app-report-card button'
    ) as HTMLButtonElement;
    button.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/reports', 1]);
  });

  it('passes the search query to the search page', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(Home);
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
      queryParams: { q: 'portefeuille', category: null },
    });
  });
});
