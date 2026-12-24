import { isPlatformServer } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import {
  GENERIC_HTTP_ERROR_MESSAGE,
  GENERIC_HTTP_ERROR_TITLE,
} from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { asapScheduler, catchError, defer, EMPTY, filter, map, of, share, switchMap, timer } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountRead,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { RESPONDENT_ACCOUNT_ID_PARAM, respondentAccountTab } from '../cases-account-respondent-navigation';
import { type AccountDetailsReadResult, AccountDetailsReadService } from '../../services/account-details-read.service';
import {
  type ApprovedOrigin,
  RespondentAccountDenialRecoveryService,
} from '../../services/respondent-account-denial-recovery.service';

export type ResolvedRespondentRead<T> = Exclude<AccountDetailsReadResult<T>, { status: 'unavailable' }>;

export interface ResolvedRespondentAccountDetails {
  accountId: number;
  header: RespondentAccountRead<RespondentAccountHeaderSummary>;
  summary?: ResolvedRespondentRead<RespondentAccountAtAGlance>;
  approvedOrigin: ApprovedOrigin | null;
}

export const respondentAccountDetailsResolver: ResolveFn<ResolvedRespondentAccountDetails | null> = (route) => {
  // Keep account reads on the authenticated browser path, including when the flag is resolved on the server.
  if (isPlatformServer(inject(PLATFORM_ID))) return null;

  // The account guard validates the parent parameter before resolution.
  const accountId = Number(route.parent!.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM));
  const maintenance = inject(OpalMaintenanceService);
  const globalStore = inject(GlobalStore);
  const reads = inject(AccountDetailsReadService);
  const denialRecovery = inject(RespondentAccountDenialRecoveryService);
  const approvedOrigin = denialRecovery.captureApprovedOrigin();
  const entryTab = respondentAccountTab(route.fragment);

  return defer(() => maintenance.getRespondentAccountHeaderSummary(accountId)).pipe(
    catchError((error: unknown) => {
      // The shared interceptor handles HTTP failures. Invalid response data can fail after HTTP succeeds.
      if (!(error instanceof HttpErrorResponse)) {
        globalStore.setBannerError({
          ...GLOBAL_ERROR_STATE,
          error: true,
          title: GENERIC_HTTP_ERROR_TITLE,
          message: GENERIC_HTTP_ERROR_MESSAGE,
        });
      }
      return EMPTY;
    }),
    switchMap((header) => {
      const details = { accountId, header, approvedOrigin };
      if (entryTab !== 'at-a-glance') return of(details);

      const summary = reads.read(
        () => maintenance.getRespondentAccountAtAGlance(accountId),
        () => denialRecovery.recordReadDenial(approvedOrigin, 'entry'),
      );
      // The shared error interceptor starts the redirect before forwarding the 403. Give the read's error
      // handler the rest of this synchronous turn to register Go back when the redirect cancels the resolver.
      const summaryWithRecovery = approvedOrigin
        ? summary.pipe(share({ resetOnRefCountZero: () => timer(0, asapScheduler) }))
        : summary;
      return summaryWithRecovery.pipe(
        filter((result) => result.status !== 'unavailable'),
        map((result) => ({ ...details, summary: result })),
      );
    }),
  );
};
