import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { CategoriesService } from '../../../../core/categories.service';
import { AuthService } from '../../../../core/auth.service';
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
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly report = signal<Report | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly resolving = signal(false);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);
  readonly canManage = computed(() => {
    const report = this.report();
    const user = this.auth.currentUser();
    return Boolean(report && user && (report.ownerId === user.id || user.role === 'ADMIN'));
  });
  readonly canResolve = computed(() => {
    const report = this.report();
    return Boolean(
      report &&
        this.canManage() &&
        report.moderationStatus === 'APPROVED' &&
        report.resolutionStatus !== 'RESOLVED'
    );
  });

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

  resolveReport(): void {
    const report = this.report();
    if (!report || !this.canResolve() || this.resolving() || this.deleting()) return;
    if (
      !window.confirm(
        'Marquer cette annonce comme résolue ? Elle disparaîtra des résultats publics.'
      )
    ) {
      return;
    }

    this.resolving.set(true);
    this.deleteError.set(null);
    this.reportsApi
      .resolve(report.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          const isOwner = report.ownerId === this.auth.currentUser()?.id;
          void this.router.navigate([isOwner ? '/my-reports' : '/search']);
        },
        error: (error: unknown) => {
          this.deleteError.set(
            apiErrorMessage(error, 'Impossible de marquer cette annonce comme résolue.')
          );
          this.resolving.set(false);
        },
      });
  }

  deleteReport(): void {
    const report = this.report();
    if (!report || !this.canManage() || this.deleting() || this.resolving()) return;
    if (!window.confirm('Supprimer cette annonce ? Cette action est irréversible.')) return;

    this.deleting.set(true);
    this.deleteError.set(null);
    this.reportsApi.delete(report.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => void this.router.navigate(['/search']),
      error: (error: unknown) => {
        this.deleteError.set(apiErrorMessage(error, 'La suppression a échoué.'));
        this.deleting.set(false);
      },
    });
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
