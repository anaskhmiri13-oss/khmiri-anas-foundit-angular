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

  readonly categories = this.categoriesApi.categories;
  readonly reports = signal<Report[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  private readonly categoryNames = computed(
    () => new Map(this.categories().map((category) => [category.id, category.name]))
  );

  constructor() {
    this.categoriesApi.load().pipe(takeUntilDestroyed()).subscribe({
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.searchQuery.set(params.get('q') ?? '');

      const type = params.get('type');
      this.selectedType.set(type === 'LOST' || type === 'FOUND' ? type : 'ALL');
      this.selectedCategory.set(params.get('categoryId') ?? 'ALL');

      this.loadReports();
    });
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
    // Refresh immediately, then keep the URL shareable/bookmarkable.
    this.loadReports();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: this.searchQuery().trim() || null,
        type: this.selectedType() === 'ALL' ? null : this.selectedType(),
        categoryId:
          this.selectedCategory() === 'ALL' ? null : this.selectedCategory(),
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

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedType.set('ALL');
    this.selectedCategory.set('ALL');
    this.applyFilters();
  }
}
