import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { CategoriesService } from '../../../../core/categories.service';
import { ReportsService } from '../../../../core/reports.service';
import { Report } from '../../../../shared/models/report.model';
import {
  reportDate,
  reportIcon,
  reportLocation,
} from '../../../../shared/utils/report-presentation';

@Component({
  selector: 'app-report-detail',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './report-detail.html',
  styleUrl: './report-detail.scss',
})
export class ReportDetail {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly reportsApi = inject(ReportsService);
  private readonly categoriesApi = inject(CategoriesService);

  readonly report = signal<Report | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  protected readonly icon = reportIcon;
  protected readonly location = reportLocation;
  protected readonly date = reportDate;

  constructor() {
    this.categoriesApi.load().pipe(takeUntilDestroyed()).subscribe({
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });

    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.load(params.get('id') ?? '');
    });
  }

  categoryName(id: string): string {
    return this.categoriesApi.nameFor(id);
  }

  private load(id: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.report.set(null);

    this.reportsApi.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (report) => {
        this.report.set(report);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, 'Annonce introuvable.'));
        this.loading.set(false);
      },
    });
  }
}
