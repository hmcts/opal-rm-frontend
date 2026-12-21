import { HttpContextToken, HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { catchError, EMPTY, throwError } from 'rxjs';
import type { AccountNoteAttempt } from '../interfaces/account-note-attempt.interface';

export const ACCOUNT_NOTES_URL = '/opal-maintenance-service/notes';
export const ACCOUNT_NOTE_ATTEMPT = new HttpContextToken<AccountNoteAttempt>(() => ({
  conflict: false,
  operationId: null,
}));

/** Handle this expected conflict before Common UI can redirect or consume the 409. */
export const accountNoteConflictInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.method !== 'POST' || request.url !== ACCOUNT_NOTES_URL || !request.context.has(ACCOUNT_NOTE_ATTEMPT))
    return next(request);
  const attempt = request.context.get(ACCOUNT_NOTE_ATTEMPT);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 409) return throwError(() => error);
      const code: unknown = error.error?.operation_id;
      attempt.conflict = true;
      attempt.operationId = typeof code === 'string' && /^[\w-]{1,100}$/.test(code) ? code : null;
      return EMPTY;
    }),
  );
};
