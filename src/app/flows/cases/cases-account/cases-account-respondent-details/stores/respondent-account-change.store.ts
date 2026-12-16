import { Router } from '@angular/router';
import { RESPONDENT_ACCOUNT_ROUTE } from '../routing/cases-account-respondent-navigation';
import type {
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import type { IOpalMaintenanceCountryReferenceDataResponse } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-country-reference-data-response.interface';
import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import {
  catchError,
  defaultIfEmpty,
  defer,
  EMPTY,
  filter,
  finalize,
  forkJoin,
  map,
  of,
  Subject,
  switchMap,
  take,
  takeUntil,
  tap,
} from 'rxjs';
import type { ICasesRespondentDetailsFormData } from '../../../components/cases-respondent-details-form/interfaces/cases-respondent-details-form-data.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { assertRespondentEditContext } from '../../../services/opal-maintenance-service/utils/opal-maintenance-respondent-edit-context';
import {
  AccountDetailsReadService,
  type AccountDetailsReadError,
  type AccountDetailsReadResult,
} from '../../services/account-details-read.service';
import { getAccountMaintenanceAccess } from '../../utils/account-details-access';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import type { RespondentAccountChangeEntry } from '../interfaces/respondent-account-change-entry.interface';
import { RespondentAccountChangeMapperService } from '../services/respondent-account-change-mapper.service';
import { accountDisplayName } from '../utils/respondent-account-display';

interface ChangeState {
  entry: RespondentAccountChangeEntry | null;
  loading: boolean;
  pending: boolean;
  dirty: boolean;
  phase: 'editing' | 'saved' | 'terminal';
  error: AccountDetailsReadError | null;
  savedAccountId: number | null;
}

const initialState: ChangeState = {
  entry: null,
  loading: false,
  pending: false,
  dirty: false,
  phase: 'editing',
  error: null,
  savedAccountId: null,
};

export const RespondentAccountChangeStore = signalStore(
  withState(initialState),
  withMethods((store) => {
    const maintenance = inject(OpalMaintenanceService);
    const reads = inject(AccountDetailsReadService);
    const mapper = inject(RespondentAccountChangeMapperService);
    const permissions = inject(PermissionsService);
    const router = inject(Router);
    const global = inject(GlobalStore);
    const pendingChanges = toObservable(store.pending);
    // Cancellation ends the old stream before another entry can publish data.
    const cancel = new Subject<void>();
    const suspendReads = new Subject<void>();
    let interruptedRead: number | null = null;
    let loadingAccountId: number | null = null;
    const destroyed = new Subject<void>();
    let generation = 0;
    inject(DestroyRef).onDestroy(() => {
      generation++;
      cancel.next();
      cancel.complete();
      suspendReads.complete();
      destroyed.next();
      destroyed.complete();
    });

    function failed(result: AccountDetailsReadResult<unknown>): void {
      if (result.status === 'failed') patchState(store, { error: result.error });
      if (result.status === 'unavailable') patchState(store, { phase: 'terminal', dirty: false });
    }

    function publishEntry(
      header: RespondentAccountHeaderSummary,
      party: AccountDetailsReadResult<RespondentAccountParty>,
      countries: AccountDetailsReadResult<IOpalMaintenanceCountryReferenceDataResponse>,
      key: number,
    ): void {
      if (party.status !== 'success' || countries.status !== 'success') {
        failed(party);
        failed(countries);
        return;
      }
      assertRespondentEditContext(header, party.value);
      const choices = countries.value.body.refData
        .filter((country) => country.active)
        .map((country) => ({ name: country.country_name, value: country.country_id }));
      if (!choices.length) throw new Error('No authoritative countries');
      const form = mapper.toFormData(party.value.body);
      for (const key of [
        'create_casefile_respondent_details_country_id',
        'create_casefile_respondent_details_third_party_country_id',
        'create_casefile_respondent_details_employer_country_id',
      ] as const) {
        const id = form[key];
        if (id !== null && !choices.some((choice) => choice.value === id))
          throw new Error('Unknown respondent country');
      }
      patchState(store, {
        entry: {
          key,
          header,
          party: party.value,
          form,
          context: {
            kind: 'account',
            caption: `${header.accountNumber} – ${accountDisplayName(header.name)}`,
            age: party.value.body.age ?? null,
          },
          countries: choices,
          countryOptions: [{ name: 'Select', value: '' }, ...choices],
        },
      });
    }

    function readRelated(
      header: AccountDetailsReadResult<RespondentAccountHeaderSummary>,
      accountId: number,
      key: number,
    ) {
      if (header.status !== 'success') {
        failed(header);
        return EMPTY;
      }
      const access = getAccountMaintenanceAccess(permissions, global.userState(), header.value.body.businessUnitId);
      if (access !== 'allowed') {
        patchState(store, { phase: 'terminal', dirty: false });
        const destination =
          access === 'denied'
            ? [RESPONDENT_ACCOUNT_ROUTE, accountId, 'respondent', 'change', 'permission-denied']
            : ['/error/permission-denied'];
        void router.navigate(destination);
        return EMPTY;
      }
      return forkJoin({
        party: reads.read(() =>
          maintenance.getRespondentDetails(accountId, header.value.body.respondentAccountPartyId),
        ),
        countries: reads.read(() => maintenance.getCountries().pipe(map((body) => ({ body, etag: null })))),
      }).pipe(tap(({ party, countries }) => publishEntry(header.value.body, party, countries, key)));
    }

    function load(accountId: number): void {
      cancel.next();
      interruptedRead = null;
      loadingAccountId = accountId;
      const current = ++generation;
      patchState(store, { ...initialState, loading: true });
      reads
        .read(() => maintenance.getRespondentAccountHeaderSummary(accountId))
        .pipe(
          switchMap((header) => readRelated(header, accountId, current)),
          catchError(() => {
            patchState(store, { error: reads.takeSharedError() });
            return EMPTY;
          }),
          finalize(() => {
            if (current === generation) patchState(store, { loading: false });
          }),
          takeUntil(cancel),
          takeUntil(suspendReads),
          takeUntil(destroyed),
        )
        .subscribe();
    }

    return {
      load,

      suspendRead(): void {
        if (!store.loading()) return;
        interruptedRead = loadingAccountId;
        suspendReads.next();
      },

      resumeRead(): void {
        if (interruptedRead !== null) load(interruptedRead);
      },

      setDirty(dirty: boolean): void {
        if (store.phase() === 'editing' && !store.pending()) patchState(store, { dirty });
      },

      /** Wait without cancelling or subscribing to the mutation again. */
      whenSaveSettled() {
        return pendingChanges.pipe(
          // A replayed value can predate this Save; check the current signal.
          filter(() => !store.pending()),
          take(1),
        );
      },

      save(form: ICasesRespondentDetailsFormData) {
        return defer(() => {
          const entry = store.entry();
          if (!entry || store.pending() || store.phase() !== 'editing') return of(false);
          const current = generation;
          patchState(store, { pending: true, error: null });
          return defer(() =>
            maintenance.replaceRespondentAccountParty(
              entry.header,
              mapper.toRequest(entry.party.body, form),
              entry.party.etag!,
            ),
          ).pipe(
            defaultIfEmpty(null),
            map((response) => {
              if (!response) {
                patchState(store, { error: reads.takeSharedError() });
                return false;
              }
              patchState(store, { phase: 'saved', dirty: false, savedAccountId: entry.header.respondentAccountId });
              return true;
            }),
            catchError((error: unknown) => {
              const terminal = error instanceof HttpErrorResponse && error.error?.retriable === false;
              if (terminal) patchState(store, { phase: 'terminal', dirty: false, entry: null });
              else patchState(store, { error: reads.takeSharedError() });
              return of(false);
            }),
            finalize(() => {
              if (current === generation) patchState(store, { pending: false });
            }),
            takeUntil(cancel),
            takeUntil(destroyed),
          );
        });
      },

      close(returningToSavedAccount = false): void {
        interruptedRead = null;
        loadingAccountId = null;
        generation++;
        cancel.next();
        patchState(store, {
          entry: null,
          loading: false,
          pending: false,
          dirty: false,
          error: null,
          savedAccountId: returningToSavedAccount ? store.savedAccountId() : null,
        });
      },

      takeSaved(accountId: number): boolean {
        const matches = store.savedAccountId() === accountId;
        patchState(store, { savedAccountId: null });
        return matches;
      },
    };
  }),
);
