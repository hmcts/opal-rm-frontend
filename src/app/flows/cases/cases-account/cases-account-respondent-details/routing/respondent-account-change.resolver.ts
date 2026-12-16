import { inject } from '@angular/core';
import { RedirectCommand, type ResolveFn, UrlTree } from '@angular/router';
import { catchError, defer, EMPTY, forkJoin, map, of, switchMap, type Observable } from 'rxjs';
import type { RespondentAccountHeaderSummary } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { assertRespondentEditContext } from '../../../services/opal-maintenance-service/utils/opal-maintenance-respondent-edit-context';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import type { AccountEditorSetupResult } from '../../types/account-editor-setup-result.type';
import type { AccountDetailsRouteLoad } from '../../routing/account-details-route-reads';
import { readAccountChangeContext } from '../../routing/account-change-context';
import type { RespondentAccountChangeEntry } from '../interfaces/respondent-account-change-entry.interface';
import { RespondentAccountChangeMapperService } from '../services/respondent-account-change-mapper.service';
import { accountDisplayName } from '../utils/respondent-account-display';
import { RESPONDENT_ACCOUNT_ROUTE } from './cases-account-respondent-navigation';

function readEditorSetup(
  header: RespondentAccountHeaderSummary,
  maintenance: OpalMaintenanceService,
  reads: AccountDetailsReadService,
  mapper: RespondentAccountChangeMapperService,
): Observable<AccountEditorSetupResult<RespondentAccountChangeEntry>> {
  const accountId = header.respondentAccountId;
  return defer(() =>
    forkJoin({
      party: reads.read(() => maintenance.getRespondentDetails(accountId, header.respondentAccountPartyId)),
      countries: reads.read(() => maintenance.getCountries().pipe(map((body) => ({ body, etag: null })))),
    }),
  ).pipe(
    map(({ party, countries }): AccountEditorSetupResult<RespondentAccountChangeEntry> => {
      if (party.status !== 'success') return party;
      if (countries.status !== 'success') return countries;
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
      return {
        status: 'ready',
        entry: {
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
      };
    }),
    catchError(() =>
      of<AccountEditorSetupResult<RespondentAccountChangeEntry>>({
        status: 'failed',
        error: reads.takeSharedError(),
      }),
    ),
  );
}

export const respondentAccountChangeResolver: ResolveFn<
  AccountDetailsRouteLoad<AccountEditorSetupResult<RespondentAccountChangeEntry>>
> = (route) => {
  const maintenance = inject(OpalMaintenanceService);
  const reads = inject(AccountDetailsReadService);
  const mapper = inject(RespondentAccountChangeMapperService);
  return readAccountChangeContext(
    {
      idParam: 'respondentAccountId',
      accountRoute: RESPONDENT_ACCOUNT_ROUTE,
      entity: 'respondent',
      header: (service, id) => service.getRespondentAccountHeaderSummary(id),
    },
    route,
  ).pipe(
    switchMap((context) => {
      if (context instanceof UrlTree) return of(new RedirectCommand(context));
      if (!context) return EMPTY;
      const header = context.body;
      return of({
        accountId: header.respondentAccountId,
        reads: () => readEditorSetup(header, maintenance, reads, mapper),
      });
    }),
  );
};
