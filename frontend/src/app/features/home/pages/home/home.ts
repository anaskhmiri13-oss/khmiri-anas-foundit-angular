import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { CategoriesService } from '../../../../core/categories.service';
import { ReportsService } from '../../../../core/reports.service';
import { ReportCard } from '../../../../shared/components/report-card/report-card';
import { Report } from '../../../../shared/models/report.model';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule, RouterLink, ReportCard],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly router = inject(Router);
  private readonly reportsApi = inject(ReportsService);
  private readonly categoriesApi = inject(CategoriesService);

  protected readonly statistics = [
    { value: '1 250+', label: 'Objets retrouvés', icon: '🎯' },
    { value: '3 800+', label: 'Annonces publiées', icon: '📦' },
    { value: '850+', label: 'Membres actifs', icon: '👥' },
    { value: '92 %', label: 'Taux de réussite', icon: '✨' },
  ];

  protected readonly categories = this.categoriesApi.categories;
  protected readonly recentReports = signal<Report[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly categoryNames = computed(
    () => new Map(this.categories().map((category) => [category.id, category.name]))
  );

  protected selectedCategory = 'ALL';
  protected searchQuery = '';

  constructor() {
    this.categoriesApi.load().pipe(takeUntilDestroyed()).subscribe({
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });

    this.reportsApi
      .list({ pageSize: 3 })
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (page) => {
          this.recentReports.set(page.items);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error));
          this.loading.set(false);
        },
      });
  }

  protected categoryName(id: string): string {
    return this.categoryNames().get(id) ?? 'Catégorie';
  }

  protected onSearch(): void {
    const query = this.searchQuery.trim();

    void this.router.navigate(['/search'], {
      queryParams: {
        q: query || null,
        categoryId: this.selectedCategory === 'ALL' ? null : this.selectedCategory,
      },
    });
  }

  protected onReportDetails(reportId: string): void {
    void this.router.navigate(['/reports', reportId]);
  }
}
