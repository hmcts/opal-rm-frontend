import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { asapScheduler, filter, map, of, share, switchMap, timer } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
} from '../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import { respondentAccountTab } from './cases-account-respondent-navigation';
import {
  type RespondentAccountReadResult,
  RespondentAccountReadService,
} from '../services/respondent-account-read.service';
import {
  type ApprovedOrigin,
  RespondentAccountDenialRecoveryService,
} from './respondent-account-denial-recovery.service';

export type ResolvedRespondentRead<T> = Exclude<RespondentAccountReadResult<T>, { status: 'unavailable' }>;

export interface ResolvedRespondentAccountDetails {
  accountId: number;
  header: ResolvedRespondentRead<RespondentAccountHeaderSummary>;
  summary?: ResolvedRespondentRead<RespondentAccountAtAGlance>;
  approvedOrigin: ApprovedOrigin | null;
}

export const respondentAccountDetailsResolver: ResolveFn<ResolvedRespondentAccountDetails | null> = (route) => {
  // Keep account reads on the authenticated browser path, including when the flag is resolved on the server.
  if (isPlatformServer(inject(PLATFORM_ID))) return null;

  // The account guard validates the parent parameter before resolution.
  const accountId = Number(route.parent!.paramMap.get('respondentAccountId'));
  const maintenance = inject(OpalMaintenanceService);
  const reads = inject(RespondentAccountReadService);
  const denialRecovery = inject(RespondentAccountDenialRecoveryService);
  const approvedOrigin = denialRecovery.captureApprovedOrigin();
  const entryTab = respondentAccountTab(route.fragment);

  return reads
    .read(() => maintenance.getRespondentAccountHeaderSummary(accountId))
    .pipe(
      filter((header) => header.status !== 'unavailable'),
      switchMap((header) => {
        const details = { accountId, header, approvedOrigin };
        if (entryTab !== 'at-a-glance') return of(details);

        const summary = reads.read(() => maintenance.getRespondentAccountAtAGlance(accountId), approvedOrigin, 'entry');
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
