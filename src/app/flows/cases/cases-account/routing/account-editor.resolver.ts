import { inject } from '@angular/core';
import { RedirectCommand, type ResolveFn, UrlTree } from '@angular/router';
import { catchError, defer, EMPTY, forkJoin, map, of, switchMap, type Observable } from 'rxjs';
import { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import type { AccountEditorSetupResult } from '../types/account-editor-setup-result.type';
import type { AccountEditorResolveConfig } from '../interfaces/account-editor-resolve-config.interface';
import type { AccountEditorRouteLoad } from '../interfaces/account-editor-route-load.interface';
import { accountChangeRouteId, readAccountChangeContext } from './account-change-context';

function readEditorSetup<Header extends { businessUnitId: number }, Details, Entry>(
  config: AccountEditorResolveConfig<Header, Details, Entry>,
  accountId: number,
  header: Header,
  maintenance: OpalMaintenanceService,
  reads: AccountDetailsReadService,
): Observable<AccountEditorSetupResult<Entry>> {
  return defer(() =>
    forkJoin({
      details: reads.read(() => config.readDetails(maintenance, header)),
      countries: reads.read(() => maintenance.getCountries().pipe(map((body) => ({ body, etag: null })))),
    }),
  ).pipe(
    map(({ details, countries }): AccountEditorSetupResult<Entry> => {
      if (details.status === 'unavailable' || countries.status === 'unavailable') return { status: 'unavailable' };
      if (details.status === 'failed') return details;
      if (countries.status === 'failed') return countries;
      return {
        status: 'ready',
        entry: config.prepare(accountId, header, details.value, countries.value.body),
      };
    }),
    catchError(() => of<AccountEditorSetupResult<Entry>>({ status: 'failed', error: reads.takeSharedError() })),
  );
}

/** Header admits entry; deferred reads let the mounted editor announce progress. */
export function createAccountEditorResolver<Header extends { businessUnitId: number }, Details, Entry>(
  configure: () => AccountEditorResolveConfig<Header, Details, Entry>,
): ResolveFn<AccountEditorRouteLoad<Header, Entry>> {
  return (route) => {
    const config = configure();
    const maintenance = inject(OpalMaintenanceService);
    const reads = inject(AccountDetailsReadService);
    const accountId = accountChangeRouteId(route, config.admission.idParam);
    return readAccountChangeContext(config.admission, route).pipe(
      switchMap((context) => {
        if (context instanceof UrlTree) return of(new RedirectCommand(context));
        if (!context) return EMPTY;
        return of({
          accountId,
          header: context,
          reads: () => readEditorSetup(config, accountId, context.body, maintenance, reads),
        });
      }),
    );
  };
}
