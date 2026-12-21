import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { sessionFailure } from '@hmcts/opal-frontend-common/interceptors/helpers';
import {
  GENERIC_HTTP_ERROR_MESSAGE,
  GENERIC_HTTP_ERROR_TITLE,
} from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { catchError, defaultIfEmpty, defer, map, type Observable, of } from 'rxjs';
export interface AccountDetailsRead<T> {
  body: T;
  etag: string | null;
}

export interface AccountDetailsReadError {
  title: string;
  message: string;
  operationId: string | null;
}

export type AccountDetailsReadResult<T> =
  | { status: 'success'; value: AccountDetailsRead<T> }
  | { status: 'failed'; error: AccountDetailsReadError }
  | { status: 'unavailable' };

type ResolvedRead<T> = Exclude<AccountDetailsReadResult<T>, { status: 'unavailable' }>;

export interface ResolvedAccountDetails<Header, Summary> {
  accountId: number;
  header: AccountDetailsRead<Header>;
  summary?: ResolvedRead<Summary>;
}

const genericReadError: AccountDetailsReadError = {
  title: GENERIC_HTTP_ERROR_TITLE,
  message: GENERIC_HTTP_ERROR_MESSAGE,
  operationId: null,
};

@Injectable()
export class AccountDetailsReadService {
  private readonly globalStore = inject(GlobalStore);

  public takeSharedError(): AccountDetailsReadError {
    const banner = this.globalStore.bannerError();
    if (!banner.error) return genericReadError;

    // Move the banner to the failed read so sibling success cannot erase it and the shell does not duplicate it.
    this.globalStore.resetBannerError();
    return {
      title: banner.title || GENERIC_HTTP_ERROR_TITLE,
      message: banner.message || GENERIC_HTTP_ERROR_MESSAGE,
      operationId: banner.operationId ?? null,
    };
  }

  public read<T>(
    request: () => Observable<AccountDetailsRead<T>>,
    onForbidden?: () => void,
  ): Observable<AccountDetailsReadResult<T>> {
    return defer(request).pipe(
      // A retryable 409 sets the shared banner and completes without a response.
      defaultIfEmpty(null),
      map((value): AccountDetailsReadResult<T> =>
        value ? { status: 'success', value } : { status: 'failed', error: this.takeSharedError() },
      ),
      catchError((error: unknown) => {
        if (!(error instanceof HttpErrorResponse)) {
          return of<AccountDetailsReadResult<T>>({ status: 'failed', error: genericReadError });
        }

        const problem = error.error as { retriable?: unknown } | null;
        if (error.status === 403 && problem?.retriable === false) onForbidden?.();
        return of<AccountDetailsReadResult<T>>(
          problem?.retriable === false && sessionFailure(error) !== 'unavailable'
            ? { status: 'unavailable' }
            : { status: 'failed', error: this.takeSharedError() },
        );
      }),
    );
  }
}
