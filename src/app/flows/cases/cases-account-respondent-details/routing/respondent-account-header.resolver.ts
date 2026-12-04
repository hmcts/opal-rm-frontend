import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { filter, map } from 'rxjs';
import type { RespondentAccountHeaderSummary } from '../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import {
  type RespondentAccountReadResult,
  RespondentAccountReadService,
} from '../services/respondent-account-read.service';
import {
  type ApprovedOrigin,
  RespondentAccountDenialRecoveryService,
} from './respondent-account-denial-recovery.service';

export interface ResolvedRespondentHeader {
  accountId: number;
  header: Exclude<RespondentAccountReadResult<RespondentAccountHeaderSummary>, { status: 'unavailable' }>;
  approvedOrigin: ApprovedOrigin | null;
}

export const respondentAccountHeaderResolver: ResolveFn<ResolvedRespondentHeader | null> = (route) => {
  // Keep account reads on the authenticated browser path, including when the flag is resolved on the server.
  if (isPlatformServer(inject(PLATFORM_ID))) return null;

  // The account guard validates the parent parameter before resolution.
  const accountId = Number(route.parent!.paramMap.get('respondentAccountId'));
  const maintenance = inject(OpalMaintenanceService);
  const reads = inject(RespondentAccountReadService);
  const denialRecovery = inject(RespondentAccountDenialRecoveryService);
  const approvedOrigin = denialRecovery.captureApprovedOrigin();

  return reads
    .read(() => maintenance.getRespondentAccountHeaderSummary(accountId))
    .pipe(
      filter((header) => header.status !== 'unavailable'),
      map((header) => ({ accountId, header, approvedOrigin })),
    );
};
