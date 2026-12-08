import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import {
  GENERIC_HTTP_ERROR_MESSAGE,
  GENERIC_HTTP_ERROR_TITLE,
} from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { catchError, EMPTY, filter, map, of, type Observable } from 'rxjs';
import type {
  ApplicantAccountAtAGlance,
  ApplicantAccountHeaderSummary,
  ApplicantAccountRead,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService, type AccountDetailsReadResult } from '../../services/account-details-read.service';

type ApplicantRead<T> = Exclude<AccountDetailsReadResult<T>, { status: 'unavailable' }>;

export interface ResolvedApplicantAccount {
  accountId: number;
  header: ApplicantAccountRead<ApplicantAccountHeaderSummary>;
  summary?: ApplicantRead<ApplicantAccountAtAGlance>;
}

export interface ApplicantAccountLoad {
  accountId: number;
  reads(atAGlance: boolean): Observable<ResolvedApplicantAccount>;
}

export const applicantAccountDetailsResolver: ResolveFn<ApplicantAccountLoad> = (route) => {
  // The Applicant route guard validates this ID before resolution.
  const accountId = Number(route.paramMap.get('applicantAccountId'));

  const maintenance = inject(OpalMaintenanceService);
  const accountReads = inject(AccountDetailsReadService);
  const global = inject(GlobalStore);

  return maintenance.getApplicantAccountHeaderSummary(accountId).pipe(
    catchError((error: unknown) => {
      // The shared interceptor leaves the error on the page that initiated navigation.
      if (!(error instanceof HttpErrorResponse)) {
        global.setBannerError({
          ...GLOBAL_ERROR_STATE,
          error: true,
          title: GENERIC_HTTP_ERROR_TITLE,
          message: GENERIC_HTTP_ERROR_MESSAGE,
        });
      }
      return EMPTY;
    }),
    map((header) => {
      const account = { accountId, header };
      return {
        accountId,
        reads: (atAGlance: boolean) =>
          atAGlance
            ? accountReads
                .read(() => maintenance.getApplicantAccountAtAGlance(accountId))
                .pipe(
                  filter((result) => result.status !== 'unavailable'),
                  map((summary) => ({ ...account, summary })),
                )
            : of(account),
      };
    }),
  );
};
