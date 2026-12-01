import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { AuthService } from '../../../../core/auth.service';
import { CategoriesService } from '../../../../core/categories.service';
import { ReportsService } from '../../../../core/reports.service';
import { Report } from '../../../../shared/models/report.model';

export function notFutureDate(control: AbstractControl): ValidationErrors | null {
  const value = control.value as string;
  if (!value) return null;

  const selected = new Date(`${value}T23:59:59`);
  return selected.getTime() > Date.now() ? { notFutureDate: true } : null;
}

@Component({
  selector: 'app-report-create',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './report-create.html',
  styleUrl: './report-create.scss',
})
export class ReportCreate {
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  private readonly reportsApi = inject(ReportsService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly auth = inject(AuthService);

  readonly categories = this.categoriesApi.categories;
  readonly submittedReport = signal<Report | null>(null);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    type: this.fb.nonNullable.control<'LOST' | 'FOUND'>('LOST', Validators.required),
    title: ['', [Validators.required, Validators.minLength(5)]],
    description: ['', [Validators.required, Validators.minLength(10)]],
    categoryId: ['', Validators.required],
    country: ['Tunisie', Validators.required],
    city: ['', Validators.required],
    locationDetail: [''],
    date: ['', [Validators.required, notFutureDate]],
  });

  constructor() {
    this.categoriesApi.load().pipe(takeUntilDestroyed()).subscribe({
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (!this.auth.isLoggedIn()) {
      this.error.set('Connectez-vous pour publier une annonce.');
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);

    this.reportsApi
      .create({
        title: value.title.trim(),
        description: value.description.trim(),
        type: value.type,
        categoryId: value.categoryId,
        country: value.country.trim(),
        city: value.city.trim(),
        locationDetails: value.locationDetail.trim() || null,
        itemDate: value.date,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.submittedReport.set(report);
          this.saving.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error));
          this.saving.set(false);
        },
      });
  }

  reset(): void {
    this.form.reset({ type: 'LOST', country: 'Tunisie', categoryId: '' });
    this.submittedReport.set(null);
    this.error.set(null);
  }
}
