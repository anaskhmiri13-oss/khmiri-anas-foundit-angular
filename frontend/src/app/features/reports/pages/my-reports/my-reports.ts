import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { CategoriesService } from '../../../../core/categories.service';
import { ReportsService } from '../../../../core/reports.service';
import {
  ModerationStatus,
  Report,
  ReportType,
  ResolutionStatus,
} from '../../../../shared/models/report.model';
import { ReportTypeLabelPipe } from '../../../../shared/pipes/report-type-label.pipe';
import {
  moderationStatusLabel,
  reportDate,
  reportIcon,
  reportLocation,
  resolutionStatusLabel,
} from '../../../../shared/utils/report-presentation';

@Component({
  selector: 'app-my-reports',
  standalone: true,
  imports: [RouterLink, ReportTypeLabelPipe],
  templateUrl: './my-reports.html',
  styleUrl: './my-reports.scss',
})
export class MyReports {
  private readonly destroyRef = inject(DestroyRef);
  private readonly reportsApi = inject(ReportsService);
  private readonly categoriesApi = inject(CategoriesService);

  readonly searchQuery = signal('');
  readonly selectedType = signal<'ALL' | ReportType>('ALL');
  readonly selectedModeration = signal<'ALL' | ModerationStatus>('ALL');
  readonly selectedResolution = signal<'ALL' | ResolutionStatus>('ALL');
  readonly page = signal(1);
  readonly pageSize = 50;

  readonly reports = signal<Report[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly actionSuccess = signal<string | null>(null);
  readonly resolvingId = signal<string | null>(null);
  readonly deletingId = signal<string | null>(null);

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.total() / this.pageSize))
  );
  readonly hasActiveFilters = computed(
    () =>
      Boolean(this.searchQuery().trim()) ||
      this.selectedType() !== 'ALL' ||
      this.selectedModeration() !== 'ALL' ||
      this.selectedResolution() !== 'ALL'
  );

  private readonly categoryNames = computed(
    () =>
      new Map(
        this.categoriesApi.categories().map((category) => [category.id, category.name])
      )
  );

  protected readonly icon = reportIcon;
  protected readonly location = reportLocation;
  protected readonly date = reportDate;
  protected readonly moderationLabel = moderationStatusLabel;
  protected readonly resolutionLabel = resolutionStatusLabel;

  constructor() {
    this.categoriesApi.load().pipe(takeUntilDestroyed()).subscribe({
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });

    this.loadReports();
  }

  categoryName(id: string): string {
    return this.categoryNames().get(id) ?? 'Catégorie';
  }

  isPubliclyVisible(report: Report): boolean {
    return (
      report.moderationStatus === 'APPROVED' &&
      report.resolutionStatus !== 'RESOLVED'
    );
  }

  canResolve(report: Report): boolean {
    return (
      report.moderationStatus === 'APPROVED' &&
      report.resolutionStatus !== 'RESOLVED'
    );
  }

  loadReports(): void {
    this.loading.set(true);
    this.error.set(null);

    const type = this.selectedType();
    const moderation = this.selectedModeration();
    const resolution = this.selectedResolution();

    this.reportsApi
      .listMine({
        q: this.searchQuery().trim() || undefined,
        type: type === 'ALL' ? undefined : type,
        moderationStatus: moderation === 'ALL' ? undefined : moderation,
        resolutionStatus: resolution === 'ALL' ? undefined : resolution,
        page: this.page(),
        pageSize: this.pageSize,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.reports.set(response.items);
          this.total.set(response.total);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'Impossible de charger vos annonces.')
          );
          this.reports.set([]);
          this.total.set(0);
          this.loading.set(false);
        },
      });
  }

  updateSearchQuery(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.loadReports();
  }

  updateType(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedType.set(value === 'LOST' || value === 'FOUND' ? value : 'ALL');
    this.page.set(1);
    this.loadReports();
  }

  updateModeration(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedModeration.set(
      value === 'PENDING' || value === 'APPROVED' || value === 'REJECTED'
        ? value
        : 'ALL'
    );
    this.page.set(1);
    this.loadReports();
  }

  updateResolution(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedResolution.set(
      value === 'OPEN' || value === 'IN_PROGRESS' || value === 'RESOLVED'
        ? value
        : 'ALL'
    );
    this.page.set(1);
    this.loadReports();
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedType.set('ALL');
    this.selectedModeration.set('ALL');
    this.selectedResolution.set('ALL');
    this.page.set(1);
    this.loadReports();
  }

  changePage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.loadReports();
  }

  resolveReport(report: Report): void {
    if (!this.canResolve(report) || this.resolvingId() || this.deletingId()) return;
    if (
      !window.confirm(
        `Marquer « ${report.title} » comme résolue ? Elle disparaîtra des résultats publics.`
      )
    ) {
      return;
    }

    this.resolvingId.set(report.id);
    this.actionError.set(null);
    this.actionSuccess.set(null);

    this.reportsApi
      .resolve(report.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          const resolutionFilter = this.selectedResolution();
          if (resolutionFilter === 'ALL' || resolutionFilter === 'RESOLVED') {
            this.reports.update((items) =>
              items.map((item) => (item.id === updated.id ? updated : item))
            );
          } else {
            this.reports.update((items) =>
              items.filter((item) => item.id !== updated.id)
            );
            this.total.update((count) => Math.max(0, count - 1));
          }
          this.actionSuccess.set(
            `« ${updated.title} » est marquée comme résolue.`
          );
          this.resolvingId.set(null);
        },
        error: (error: unknown) => {
          this.actionError.set(
            apiErrorMessage(error, 'Impossible de marquer cette annonce comme résolue.')
          );
          this.resolvingId.set(null);
        },
      });
  }

  deleteReport(report: Report): void {
    if (this.deletingId() || this.resolvingId()) return;
    if (
      !window.confirm(
        `Supprimer « ${report.title} » ? Cette action est irréversible.`
      )
    ) {
      return;
    }

    this.deletingId.set(report.id);
    this.actionError.set(null);
    this.actionSuccess.set(null);

    this.reportsApi
      .delete(report.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.reports.update((items) =>
            items.filter((item) => item.id !== report.id)
          );
          this.total.update((count) => Math.max(0, count - 1));
          this.actionSuccess.set(`« ${report.title} » a été supprimée.`);
          this.deletingId.set(null);
        },
        error: (error: unknown) => {
          this.actionError.set(
            apiErrorMessage(error, 'La suppression a échoué.')
          );
          this.deletingId.set(null);
        },
      });
  }
}
