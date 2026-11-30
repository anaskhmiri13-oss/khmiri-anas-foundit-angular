import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ReportCard } from '../../../../shared/components/report-card/report-card';
import {
  ALL_CATEGORIES,
  MOCK_REPORTS,
  REPORT_CATEGORIES,
} from '../../../../shared/mocks/reports.mock';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [ReportCard],
  templateUrl: './search.html',
  styleUrl: './search.scss',
})
export class Search {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly searchQuery = signal('');
  protected readonly selectedType = signal<'ALL' | 'LOST' | 'FOUND'>('ALL');
  protected readonly selectedCategory = signal('ALL');

  protected readonly categories = ALL_CATEGORIES;
  protected readonly reports = MOCK_REPORTS;

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((params) => {
        this.searchQuery.set(params.get('q') ?? '');

        const type = params.get('type');
        this.selectedType.set(
          type === 'LOST' || type === 'FOUND' ? type : 'ALL'
        );

        const category = params.get('category');
        this.selectedCategory.set(
          category && REPORT_CATEGORIES.includes(category) ? category : 'ALL'
        );
      });
  }

  protected readonly filteredReports = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const type = this.selectedType();
    const category = this.selectedCategory();

    return this.reports.filter((report) => {
      const matchesQuery =
        !query ||
        report.title.toLowerCase().includes(query) ||
        report.description.toLowerCase().includes(query) ||
        report.location.toLowerCase().includes(query);

      const matchesType = type === 'ALL' || report.type === type;

      const matchesCategory =
        category === 'ALL' || report.category === category;

      return matchesQuery && matchesType && matchesCategory;
    });
  });

  protected onReportDetails(reportId: number): void {
    void this.router.navigate(['/reports', reportId]);
  }

  protected updateSearchQuery(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected updateType(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedType.set(select.value as 'ALL' | 'LOST' | 'FOUND');
  }

  protected updateCategory(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedCategory.set(select.value);
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedType.set('ALL');
    this.selectedCategory.set('ALL');
  }
}
