import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { readToken } from './token-storage';

/** Attach the JWT to every call to our API, without touching third-party URLs. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = readToken();
  if (!token || !request.url.startsWith(environment.apiUrl)) {
    return next(request);
  }

  return next(
    request.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    })
  );
};
