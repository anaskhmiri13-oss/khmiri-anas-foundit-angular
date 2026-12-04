import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { AuthService } from '../../../../core/auth.service';

/** Only allow redirects to an internal path, never to another origin. */
function internalReturnUrl(value: string | null): string {
  return value?.startsWith('/') && !value.startsWith('//') ? value : '/';
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: '../../auth.scss',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly submitted = signal(false);
  readonly error = signal<string | null>(null);
  readonly loading = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    const value = this.form.getRawValue();
    this.auth.login({ email: value.email.trim(), password: value.password }).subscribe({
      next: () => {
        this.submitted.set(true);
        this.loading.set(false);
        void this.router.navigate([
          internalReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')),
        ]);
      },
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, 'Identifiants invalides.'));
        this.loading.set(false);
      },
    });
  }
}
