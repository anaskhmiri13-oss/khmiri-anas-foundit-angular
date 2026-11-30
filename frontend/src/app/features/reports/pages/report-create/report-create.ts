import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ALL_CATEGORIES } from '../../../../shared/mocks/reports.mock';
import { Report, ReportType } from '../../../../shared/models/report.model';

export function notFutureDate(control: AbstractControl): ValidationErrors | null {
  const value = control.value as string;
  if (!value) {
    return null;
  }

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
  private readonly fb = inject(FormBuilder);

  readonly categories = ALL_CATEGORIES.slice(1);
  readonly submittedReport = signal<Report | null>(null);

  readonly form = this.fb.nonNullable.group({
    type: this.fb.nonNullable.control<ReportType>('LOST', Validators.required),
    title: ['', [Validators.required, Validators.minLength(5)]],
    description: ['', [Validators.required, Validators.minLength(10)]],
    category: ['', Validators.required],
    country: ['Tunisie', Validators.required],
    city: ['', Validators.required],
    locationDetail: [''],
    date: ['', [Validators.required, notFutureDate]],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.submittedReport.set({
      id: 0,
      title: value.title,
      description: value.description,
      category: value.category,
      type: value.type,
      location: [value.city, value.country, value.locationDetail]
        .filter(Boolean)
        .join(', '),
      date: value.date,
      icon: value.type === 'LOST' ? '🔎' : '✨',
    });
  }

  reset(): void {
    this.form.reset({ type: 'LOST', country: 'Tunisie' });
    this.submittedReport.set(null);
  }
}
