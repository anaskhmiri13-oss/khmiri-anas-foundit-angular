import { HttpErrorResponse } from '@angular/common/http';

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

/** Turn an API failure into a message safe to display in a template. */
export function apiErrorMessage(
  error: unknown,
  fallback = 'Une erreur est survenue. Réessayez.'
): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as ApiErrorBody | null;
    if (body?.error?.message) return body.error.message;
    if (error.status === 0) {
      return "L'API est injoignable. Vérifiez qu'elle est démarrée.";
    }
    return fallback;
  }
  return fallback;
}
