import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriesService } from '../../../../core/categories.service';
import { Category } from '../../../../shared/models/category.model';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './categories.html',
  styleUrl: './categories.scss',
})
export class AdminCategories implements OnInit {
  private readonly categoriesApi = inject(CategoriesService);
  private readonly fb = inject(FormBuilder);
  protected readonly categories = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    description: ['', [Validators.maxLength(500)]],
  });

  ngOnInit(): void { this.loadCategories(); }

  private loadCategories(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.categoriesApi.loadAllForAdmin().subscribe({
      next: (items) => { this.categories.set(items); this.loading.set(false); },
      error: () => { this.errorMessage.set('Impossible de charger les catégories. Réessayez.'); this.loading.set(false); },
    });
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.form.reset({ name: '', description: '' });
    this.clearMessages();
  }

  protected edit(category: Category): void {
    this.editingId.set(category.id);
    this.form.reset({ name: category.name, description: category.description ?? '' });
    this.clearMessages();
  }

  protected cancelEdit(): void { this.startCreate(); }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.clearMessages();
    this.saving.set(true);
    const values = this.form.getRawValue();
    const payload = {
      name: values.name.trim(),
      ...(values.description.trim() ? { description: values.description.trim() } : {}),
    };
    const id = this.editingId();
    const request = id ? this.categoriesApi.update(id, payload) : this.categoriesApi.create(payload);
    request.subscribe({
      next: () => {
        this.categories.set(this.categoriesApi.categories());
        this.successMessage.set(id ? 'Catégorie modifiée.' : 'Catégorie créée.');
        this.editingId.set(null);
        this.form.reset({ name: '', description: '' });
        this.saving.set(false);
      },
      error: (error: unknown) => { this.errorMessage.set(this.apiError(error)); this.saving.set(false); },
    });
  }

  protected toggleActive(category: Category): void {
    if (this.saving() || this.deletingId()) return;
    this.clearMessages();
    this.saving.set(true);
    this.categoriesApi.update(category.id, { isActive: !category.isActive }).subscribe({
      next: () => {
        this.categories.set(this.categoriesApi.categories());
        this.successMessage.set(category.isActive ? 'Catégorie désactivée.' : 'Catégorie activée.');
        this.saving.set(false);
      },
      error: (error: unknown) => { this.errorMessage.set(this.apiError(error)); this.saving.set(false); },
    });
  }

  protected remove(category: Category): void {
    if (this.saving() || this.deletingId()) return;
    if (!window.confirm(`Supprimer la catégorie « ${category.name} » ?`)) return;
    this.clearMessages();
    this.deletingId.set(category.id);
    this.categoriesApi.delete(category.id).subscribe({
      next: () => {
        this.categories.set(this.categoriesApi.categories());
        this.successMessage.set('Catégorie supprimée.');
        this.deletingId.set(null);
      },
      error: (error: unknown) => { this.errorMessage.set(this.apiError(error)); this.deletingId.set(null); },
    });
  }

  private clearMessages(): void { this.errorMessage.set(''); this.successMessage.set(''); }

  private apiError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = error.error?.error?.code;
      if (code === 'CATEGORY_IN_USE') return 'Cette catégorie est utilisée par des annonces et ne peut pas être supprimée.';
      if (code === 'CATEGORY_TAKEN') return 'Une catégorie porte déjà ce nom.';
      return error.error?.error?.message ?? 'La requête a échoué. Réessayez.';
    }
    return 'La requête a échoué. Réessayez.';
  }
}
