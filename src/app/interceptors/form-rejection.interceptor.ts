import { HttpContextToken, HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { GENERIC_HTTP_ERROR_TITLE } from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { catchError, EMPTY, throwError } from 'rxjs';

export const FORM_REJECTION_MESSAGE = new HttpContextToken<string | null>(() => null);

/** Opted-in writes can explain a rejected submission before Common UI redirects away from the form. */
export const formRejectionInterceptor: HttpInterceptorFn = (request, next) => {
  const message = request.context.get(FORM_REJECTION_MESSAGE);
  if (!message) return next(request);

  const global = inject(GlobalStore);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 400 || error.error?.retriable !== false) {
        return throwError(() => error);
      }
      global.setBannerError({
        ...GLOBAL_ERROR_STATE,
        error: true,
        title: GENERIC_HTTP_ERROR_TITLE,
        message,
        operationId: error.error.operation_id ?? null,
      });
      // The shared editor consumes the banner on completion without a successful response.
      return EMPTY;
    }),
  );
};
