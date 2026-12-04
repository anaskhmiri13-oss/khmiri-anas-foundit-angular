import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { AuthService } from '../../../../core/auth.service';

export function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmation = control.get('confirmPassword')?.value;

  return password === confirmation ? null : { passwordsMatch: true };
}

/** The API trims the name and requires at least two meaningful characters. */
export function meaningfulName(control: AbstractControl): ValidationErrors | null {
  return (control.value as string).trim().length >= 2
    ? null
    : { meaningfulName: true };
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: '../../auth.scss',
})
export class Register {
  private readonly auth = inject(AuthService);

  readonly submitted = signal<{ fullName: string; email: string } | null>(null);
  readonly error = signal<string | null>(null);
  readonly loading = signal(false);

  readonly form = new FormGroup(
    {
      fullName: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.minLength(2),
          meaningfulName,
        ],
      }),
      email: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.email],
      }),
      phone: new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(30)],
      }),
      password: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(8)],
      }),
      confirmPassword: new FormControl('', {
        nonNullable: true,
        validators: Validators.required,
      }),
    },
    { validators: passwordsMatch }
  );

  onSubmit(): void {
    const emailControl = this.form.controls.email;
    const normalizedEmail = emailControl.value.trim().toLowerCase();
    if (emailControl.value !== normalizedEmail) {
      emailControl.setValue(normalizedEmail);
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.loading.set(true);
    this.error.set(null);

    this.auth
      .register({
        fullName: value.fullName.trim(),
        email: value.email,
        password: value.password,
        phone: value.phone.trim() || undefined,
      })
      .subscribe({
        next: (user) => {
          this.submitted.set({ fullName: user.fullName, email: user.email });
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, "L'inscription a échoué."));
          this.loading.set(false);
        },
      });
  }
}
