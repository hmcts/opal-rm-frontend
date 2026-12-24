import { inject } from '@angular/core';
import { RedirectCommand, type ResolveFn, UrlTree } from '@angular/router';
import { catchError, defer, EMPTY, forkJoin, map, of, switchMap, type Observable } from 'rxjs';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import type { AccountEditorSetupResult } from '../../types/account-editor-setup-result.type';
import type { AccountEditorResolveConfig } from '../interfaces/account-editor-resolve-config.interface';
import type { AccountEditorRouteLoad } from '../interfaces/account-editor-route-load.interface';
import { accountChangeRouteId, readAccountChangeContext } from '../account-change-context';

export function readEditorCountries(maintenance: OpalMaintenanceService) {
  return maintenance.getCountries();
}

function readEditorSetup<Header extends { businessUnitId: number }, Details, Entry, ReferenceData>(
  config: AccountEditorResolveConfig<Header, Details, Entry, ReferenceData>,
  accountId: number,
  context: AccountDetailsRead<Header>,
  maintenance: OpalMaintenanceService,
  reads: AccountDetailsReadService,
): Observable<AccountEditorSetupResult<Entry>> {
  return defer(() => {
    if ('prepareHeader' in config) {
      return of<AccountEditorSetupResult<Entry>>({ status: 'ready', entry: config.prepareHeader(accountId, context) });
    }
    const header = context.body;
    return forkJoin({
      details: reads.read(() => config.readDetails(maintenance, header)),
      referenceData: reads.read(() =>
        config.readReferenceData(maintenance, header).pipe(map((body) => ({ body, etag: null }))),
      ),
    }).pipe(
      map(({ details, referenceData }): AccountEditorSetupResult<Entry> => {
        if (details.status === 'unavailable' || referenceData.status === 'unavailable')
          return { status: 'unavailable' };
        if (details.status === 'failed') return details;
        if (referenceData.status === 'failed') return referenceData;
        return {
          status: 'ready',
          entry: config.prepare(accountId, header, details.value, referenceData.value.body),
        };
      }),
    );
  }).pipe(catchError(() => of<AccountEditorSetupResult<Entry>>({ status: 'failed', error: reads.takeSharedError() })));
}

/** Header admits entry; deferred reads let the mounted editor announce progress. */
export function createAccountEditorResolver<Header extends { businessUnitId: number }, Details, Entry, ReferenceData>(
  configure: () => AccountEditorResolveConfig<Header, Details, Entry, ReferenceData>,
): ResolveFn<AccountEditorRouteLoad<Header, Entry>> {
  return (route) => {
    const config = configure();
    const maintenance = inject(OpalMaintenanceService);
    const reads = inject(AccountDetailsReadService);
    const accountId = accountChangeRouteId(route, config.admission.idParam);
    return readAccountChangeContext(config.admission, route).pipe(
      switchMap((context) => {
        if (context instanceof RedirectCommand) return of(context);
        if (context instanceof UrlTree) return of(new RedirectCommand(context));
        if (!context) return EMPTY;
        return of({
          accountId,
          header: context,
          reads: () => readEditorSetup(config, accountId, context, maintenance, reads),
        });
      }),
    );
  };
}
