import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { AuthService } from '../../../../core/auth.service';
import { CategoriesService } from '../../../../core/categories.service';
import { ReportsService } from '../../../../core/reports.service';
import { Report } from '../../../../shared/models/report.model';

export function notFutureDate(control: AbstractControl): ValidationErrors | null {
  const value = control.value as string;
  if (!value) return null;

  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');

  return value > today ? { notFutureDate: true } : null;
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
  private readonly route = inject(ActivatedRoute);

  readonly categories = this.categoriesApi.categories;
  readonly submittedReport = signal<Report | null>(null);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly loading = signal(false);
  readonly isEditing = signal(false);
  readonly canEdit = signal(true);
  readonly imagePreview = signal<string | null>(null);
  readonly imageError = signal<string | null>(null);
  private selectedImage: string | null = null;
  private reportId: string | null = null;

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
    this.reportId = this.route.snapshot.paramMap.get('id');
    this.isEditing.set(Boolean(this.reportId));
    this.categoriesApi.load().pipe(takeUntilDestroyed()).subscribe({
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });
    if (this.reportId) this.loadReport(this.reportId);
  }

  private loadReport(id: string): void {
    this.loading.set(true);
    this.reportsApi.getMine(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (report) => {
        const user = this.auth.currentUser();
        if (report.ownerId !== user?.id && user?.role !== 'ADMIN') {
          this.canEdit.set(false);
          this.error.set('Vous ne pouvez pas modifier cette annonce.');
          this.loading.set(false);
          return;
        }
        this.form.patchValue({
          type: report.type,
          title: report.title,
          description: report.description,
          categoryId: report.categoryId,
          country: report.country,
          city: report.city,
          locationDetail: report.locationDetails ?? '',
          date: report.itemDate.slice(0, 10),
        });
        this.imagePreview.set(report.imageUrl);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, 'Annonce introuvable.'));
        this.loading.set(false);
      },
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

    const locationDetails = value.locationDetail.trim();

    const payload = {
      title: value.title.trim(),
      description: value.description.trim(),
      type: value.type,
      categoryId: value.categoryId,
      country: value.country.trim(),
      city: value.city.trim(),
      ...(locationDetails ? { locationDetails } : {}),
      itemDate: value.date,
      ...(this.selectedImage ? { imageUrl: this.selectedImage } : {}),
    };
    const request = this.reportId
      ? this.reportsApi.update(this.reportId, payload)
      : this.reportsApi.create(payload);

    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.imageError.set(null);
    if (!file) return;
    const supportedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!supportedTypes.includes(file.type)) {
      this.imageError.set('Choisissez une image JPEG, PNG ou WebP.');
      input.value = '';
      return;
    }
    if (file.size > 512 * 1024) {
      this.imageError.set('La taille maximale est de 512 Ko.');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.selectedImage = reader.result;
        this.imagePreview.set(reader.result);
      }
    };
    reader.onerror = () => this.imageError.set('Impossible de lire cette image.');
    reader.readAsDataURL(file);
  }

  reset(): void {
    this.form.reset({ type: 'LOST', country: 'Tunisie', categoryId: '' });
    this.submittedReport.set(null);
    this.error.set(null);
    this.selectedImage = null;
    this.imagePreview.set(null);
    this.imageError.set(null);
  }
}
