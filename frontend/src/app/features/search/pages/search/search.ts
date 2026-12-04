import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { CategoriesService } from '../../../../core/categories.service';
import { ReportsService } from '../../../../core/reports.service';
import { ReportCard } from '../../../../shared/components/report-card/report-card';
import { Report, ReportType } from '../../../../shared/models/report.model';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [ReportCard],
  templateUrl: './search.html',
  styleUrl: './search.scss',
})
export class Search {
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly reportsApi = inject(ReportsService);
  private readonly categoriesApi = inject(CategoriesService);

  readonly searchQuery = signal('');
  readonly selectedType = signal<'ALL' | ReportType>('ALL');
  readonly selectedCategory = signal('ALL');
  readonly selectedCountry = signal('');
  readonly selectedCity = signal('');

  readonly categories = this.categoriesApi.categories;
  readonly reports = signal<Report[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  private readonly categoryNames = computed(
    () => new Map(this.categories().map((category) => [category.id, category.name]))
  );

  private appliedFilterKey = '';

  constructor() {
    this.categoriesApi.load().pipe(takeUntilDestroyed()).subscribe({
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const q = (params.get('q') ?? '').trim();
      const type = params.get('type');
      const categoryId = params.get('categoryId') ?? 'ALL';
      const country = (params.get('country') ?? '').trim();
      const city = (params.get('city') ?? '').trim();
      const key = this.filterKey(q, type ?? 'ALL', categoryId, country, city);

      // applyFilters() already loaded these values before syncing the URL.
      if (key === this.appliedFilterKey) return;
      this.appliedFilterKey = key;

      this.searchQuery.set(q);
      this.selectedType.set(type === 'LOST' || type === 'FOUND' ? type : 'ALL');
      this.selectedCategory.set(categoryId);
      this.selectedCountry.set(country);
      this.selectedCity.set(city);

      this.loadReports();
    });
  }

  private filterKey(
    q: string,
    type: string,
    categoryId: string,
    country: string,
    city: string
  ): string {
    return JSON.stringify({ q, type, categoryId, country, city });
  }

  categoryName(id: string): string {
    return this.categoryNames().get(id) ?? 'Catégorie';
  }

  private loadReports(): void {
    this.loading.set(true);
    this.error.set(null);

    const type = this.selectedType();
    this.reportsApi
      .list({
        q: this.searchQuery().trim() || undefined,
        type: type === 'ALL' ? undefined : type,
        categoryId:
          this.selectedCategory() === 'ALL' ? undefined : this.selectedCategory(),
        country: this.selectedCountry().trim() || undefined,
        city: this.selectedCity().trim() || undefined,
        pageSize: 50,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.reports.set(page.items);
          this.total.set(page.total);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error));
          this.reports.set([]);
          this.total.set(0);
          this.loading.set(false);
        },
      });
  }

  private applyFilters(): void {
    const q = this.searchQuery().trim();
    const type = this.selectedType();
    const categoryId = this.selectedCategory();
    const country = this.selectedCountry().trim();
    const city = this.selectedCity().trim();

    // Refresh immediately, then keep the URL shareable/bookmarkable. The
    // queryParamMap subscription will see the same key and skip a second call.
    this.appliedFilterKey = this.filterKey(q, type, categoryId, country, city);
    this.loadReports();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: q || null,
        type: type === 'ALL' ? null : type,
        categoryId: categoryId === 'ALL' ? null : categoryId,
        country: country || null,
        city: city || null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  onReportDetails(reportId: string): void {
    void this.router.navigate(['/reports', reportId]);
  }

  updateSearchQuery(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.applyFilters();
  }

  updateType(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedType.set(value === 'LOST' || value === 'FOUND' ? value : 'ALL');
    this.applyFilters();
  }

  updateCategory(event: Event): void {
    this.selectedCategory.set((event.target as HTMLSelectElement).value);
    this.applyFilters();
  }

  updateCountry(event: Event): void {
    this.selectedCountry.set((event.target as HTMLInputElement).value);
    this.applyFilters();
  }

  updateCity(event: Event): void {
    this.selectedCity.set((event.target as HTMLInputElement).value);
    this.applyFilters();
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedType.set('ALL');
    this.selectedCategory.set('ALL');
    this.selectedCountry.set('');
    this.selectedCity.set('');
    this.applyFilters();
  }
}
