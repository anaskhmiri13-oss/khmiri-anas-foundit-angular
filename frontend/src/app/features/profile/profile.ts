import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
import { apiErrorMessage } from '../../core/api-error';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <main class="profile-page">
      <h1>Mon profil</h1>
      @if (success()) { <p role="status">{{ success() }}</p> }
      @if (error()) { <p role="alert">{{ error() }}</p> }
      <form [formGroup]="form" (ngSubmit)="save()">
        <label>Nom complet<input formControlName="fullName" maxlength="120" /></label>
        @if (form.controls.fullName.invalid && form.controls.fullName.touched) { <small>Le nom doit contenir au moins 2 caractères.</small> }
        <label>E-mail<input [value]="auth.currentUser()?.email ?? ''" disabled /></label>
        <label>Téléphone<input formControlName="phone" maxlength="30" /></label>
        <button type="submit" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
      </form>
    </main>
  `,
  styles: [`
    .profile-page { width:min(100% - 32px,680px); margin:48px auto; padding:28px; background:white; border:1px solid #e2e8f0; border-radius:16px; }
    form,label { display:grid; gap:8px; } form { gap:18px; } label { font-weight:650; }
    input { min-height:44px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font:inherit; }
    button { width:max-content; padding:12px 20px; border:0; border-radius:8px; color:white; background:#2563eb; font-weight:700; }
    [role="alert"],small { color:#b91c1c; } [role="status"] { color:#166534; }
  `],
})
export class Profile {
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  readonly saving = signal(false);
  readonly success = signal('');
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    fullName: [this.auth.currentUser()?.fullName ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    phone: [this.auth.currentUser()?.phone ?? '', Validators.maxLength(30)],
  });

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true); this.error.set(''); this.success.set('');
    const value = this.form.getRawValue();
    this.auth.updateProfile({ fullName: value.fullName.trim(), phone: value.phone.trim() || null }).subscribe({
      next: user => { this.form.patchValue({ fullName: user.fullName, phone: user.phone ?? '' }); this.success.set('Profil mis à jour.'); this.saving.set(false); },
      error: error => { this.error.set(apiErrorMessage(error)); this.saving.set(false); },
    });
  }
}
