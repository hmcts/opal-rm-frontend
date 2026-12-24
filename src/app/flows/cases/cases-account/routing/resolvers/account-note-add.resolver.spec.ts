import { TestBed } from '@angular/core/testing';
import {
  convertToParamMap,
  provideRouter,
  RedirectCommand,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { EMPTY, firstValueFrom, map, of, throwError, type Observable } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as minor } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountEditorRouteLoad } from '../interfaces/account-editor-route-load.interface';
import type { AccountNoteAddEntry } from '../../interfaces/account-note-add-entry.interface';
import type { AccountNoteConfig } from '../interfaces/account-note-config.interface';
import type { AccountNoteHeader } from '../interfaces/account-note-header.interface';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { ACCOUNT_NOTE_CONFIG, accountNoteAddResolver, noteHeader } from './account-note-add.resolver';

const config: AccountNoteConfig = {
  action: 'note',
  entity: 'note',
  recordType: 'minor creditor account',
  idParam: 'accountId',
  accountRoute: '/cases/account/minor-creditor',
  tabs: [],
  navigationInfo: {},
  header: (service, id) =>
    service
      .getMinorCreditorAccountHeaderSummary(id)
      .pipe(map((read) => noteHeader(read, read.body.creditorAccountId, 'Example'))),
};

async function resolve(id: number, result: Observable<unknown>, grants = [6, 32]) {
  const header = vi.fn(() => result);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      AccountDetailsReadService,
      { provide: ACCOUNT_NOTE_CONFIG, useValue: config },
      {
        provide: OpalMaintenanceService,
        useValue: {
          getMinorCreditorAccountHeaderSummary: header,
        },
      },
    ],
  });
  const global = TestBed.inject(GlobalStore);
  const user = structuredClone(OPAL_USER_STATE_MOCK);
  user.business_unit_users = [
    {
      ...user.business_unit_users[0],
      business_unit_id: 44,
      permissions: grants.map((permission_id) => ({ permission_id, permission_name: 'Test' })),
    },
  ];
  global.setUserState(user);
  const route = {
    paramMap: convertToParamMap({}),
    parent: { paramMap: convertToParamMap({ [config.idParam]: String(id) }) },
  } as ActivatedRouteSnapshot;
  const output = TestBed.runInInjectionContext(() =>
    accountNoteAddResolver(route, {} as RouterStateSnapshot),
  ) as Observable<AccountEditorRouteLoad<AccountNoteHeader, AccountNoteAddEntry> | RedirectCommand>;
  const load = await firstValueFrom(output, { defaultValue: null });
  expect(header.mock.calls).toEqual(grants.includes(6) ? [[id]] : []);
  if (!load) return { banner: global.bannerError() };
  if (load instanceof RedirectCommand) return { denied: load.redirectTo.toString() };
  const prepared = await firstValueFrom(load.reads(false));
  expect(header).toHaveBeenCalledTimes(1);
  return prepared;
}

it.each([null, '', '   '])('rejects unusable ETag %j', async (etag) => {
  expect(await resolve(11751, of({ body: minor, etag }))).toMatchObject({ status: 'failed' });
});
it('rejects a different account despite a matching version', async () => {
  expect(await resolve(1, of({ body: minor, etag: '"7"' }))).toMatchObject({ status: 'failed' });
});
it.each([EMPTY, throwError(() => new Error('Malformed response')), of({ body: null, etag: '"7"' })])(
  'restores the shared banner on failed entry %#',
  async (result) => {
    expect(await resolve(11751, result)).toMatchObject({
      banner: { error: true, title: 'There was a problem' },
    });
  },
);
it.each([[6, 7], [32], []])('denies without both required grants %#', async (...grants) => {
  expect(await resolve(11751, of({ body: minor, etag: '"7"' }), grants)).toEqual({
    denied: '/error/permission-denied',
  });
});
it('uses the new owner for local denial', async () => {
  expect(await resolve(11751, of({ body: { ...minor, businessUnitId: 9 }, etag: '"7"' }))).toEqual({
    denied: '/cases/account/minor-creditor/11751/note/add/permission-denied',
  });
});
