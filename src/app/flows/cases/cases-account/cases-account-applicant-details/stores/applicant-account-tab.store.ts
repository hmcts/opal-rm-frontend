import { DestroyRef, inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { defer, finalize, map, type Observable, of, Subject, takeUntil } from 'rxjs';
import {
  GENERIC_HTTP_ERROR_MESSAGE,
  GENERIC_HTTP_ERROR_TITLE,
} from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import type { ApplicantAccountDetails } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import type { ApplicantAccountIdentity } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-identity.interface';
import { matchesApplicantAccountIdentity } from '../../../services/opal-maintenance-service/utils/opal-maintenance-applicant-identity';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import {
  AccountDetailsReadService,
  type AccountDetailsRead,
  type AccountDetailsReadError,
} from '../../services/account-details-read.service';
import { ApplicantAccountDetailsStore } from './applicant-account-details.store';

export const ApplicantAccountTabStore = signalStore(
  withState({
    accountId: null as number | null,
    data: null as AccountDetailsRead<ApplicantAccountDetails> | null,
    error: null as AccountDetailsReadError | null,
    loading: false,
  }),
  withMethods((store) => {
    const maintenance = inject(OpalMaintenanceService);
    const reads = inject(AccountDetailsReadService);
    const parent = inject(ApplicantAccountDetailsStore);
    const cancelled = new Subject<void>();
    let expected: ApplicantAccountIdentity | null = null;
    let resumable: ApplicantAccountIdentity | null = null;
    let interrupted: (() => void) | undefined;
    inject(DestroyRef).onDestroy(() => {
      cancelled.next();
      cancelled.complete();
    });

    function load(context: ApplicantAccountIdentity, observe: boolean): Observable<string | null> {
      const identity: ApplicantAccountIdentity = {
        applicantAccountId: context.applicantAccountId,
        respondentAccountId: context.respondentAccountId,
        applicantAccountPartyId: context.applicantAccountPartyId,
        partyId: context.partyId,
      };
      return defer(() => {
        expected = identity;
        resumable = observe ? identity : null;
        patchState(store, { loading: true, error: null });
        return reads
          .read(() => maintenance.getApplicantAccountDetails(identity.applicantAccountId, identity))
          .pipe(
            map((result) => {
              if (result.status === 'unavailable') {
                patchState(store, { data: null });
                parent.markUnavailable();
                return null;
              }
              if (result.status === 'failed') {
                patchState(store, { error: result.error });
                return null;
              }
              patchState(store, { data: result.value, error: null });
              if (observe) parent.observeTab(identity.applicantAccountId, result.value.etag);
              return result.value.etag;
            }),
            finalize(() => patchState(store, { loading: false })),
          );
      }).pipe(takeUntil(cancelled));
    }

    return {
      open(header: ApplicantAccountIdentity): void {
        if (store.accountId() === header.applicantAccountId) return;
        cancelled.next();
        interrupted = undefined;
        patchState(store, { accountId: header.applicantAccountId, data: null, error: null });
        load(header, true).subscribe();
      },
      reload(accountId: number): Observable<string | null> {
        const header = parent.header().data;
        if (header?.body.applicantAccountId !== accountId) return of(null);
        return load(header.body, false);
      },
      accept(header: ApplicantAccountIdentity): boolean {
        if (expected && matchesApplicantAccountIdentity(header, expected)) return true;
        patchState(store, {
          data: null,
          error: { title: GENERIC_HTTP_ERROR_TITLE, message: GENERIC_HTTP_ERROR_MESSAGE, operationId: null },
        });
        return false;
      },
      cancel(): void {
        const context = resumable;
        interrupted = store.loading() && context ? () => load(context, true).subscribe() : undefined;
        cancelled.next();
      },
      resume(): void {
        const pending = interrupted;
        interrupted = undefined;
        pending?.();
      },
    };
  }),
);
