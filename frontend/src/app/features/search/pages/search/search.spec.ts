import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Search } from './search';

describe('Search', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Search],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('shows all reports by default', async () => {
    const fixture = TestBed.createComponent(Search);
    await fixture.whenStable();

    const cards = fixture.nativeElement.querySelectorAll('app-report-card');
    expect(cards.length).toBe(6);
  });

  it('filters reports by keyword', async () => {
    const fixture = TestBed.createComponent(Search);
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector(
      'input[type="search"]'
    ) as HTMLInputElement;
    input.value = 'iphone';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('app-report-card');
    expect(cards.length).toBe(1);
  });

  it('navigates to the report detail when details are requested', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(Search);
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector(
      'app-report-card button'
    ) as HTMLButtonElement;
    button.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/reports', 1]);
  });
});
