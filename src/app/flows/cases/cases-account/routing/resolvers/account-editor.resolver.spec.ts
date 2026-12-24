import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  convertToParamMap,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { firstValueFrom, of, type Observable } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import type { AccountEditorRouteLoad } from '../interfaces/account-editor-route-load.interface';
import { createAccountEditorResolver } from './account-editor.resolver';

describe('Header-only editor setup', () => {
  const header = { body: { businessUnitId: 9 }, etag: '"7"' };
  async function resolve(prepareHeader: (id: number, read: typeof header) => { version: string }) {
    const read = vi.fn(() => of(header));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        AccountDetailsReadService,
        { provide: OpalMaintenanceService, useValue: {} },
        {
          provide: GlobalStore,
          useValue: { userState: () => ({ business_unit_users: [{}] }), bannerError: () => ({ error: false }) },
        },
        {
          provide: PermissionsService,
          useValue: {
            getUniquePermissions: () => [PERMISSIONS['search-and-view-accounts']],
            hasPermissionAccess: () => true,
            hasBusinessUnitPermissionAccess: () => true,
          },
        },
      ],
    });
    const resolver = createAccountEditorResolver<typeof header.body, never, { key: number; version: string }, never>(
      () => ({
        admission: { idParam: 'id', accountRoute: '/account', entity: 'case-type', header: read },
        prepareHeader: (id, value) => prepareHeader(id, { body: value.body, etag: value.etag ?? '' }),
      }),
    );
    const route = { paramMap: convertToParamMap({ id: '17' }) } as ActivatedRouteSnapshot;
    const result = TestBed.runInInjectionContext(() => resolver(route, {} as RouterStateSnapshot)) as Observable<
      AccountEditorRouteLoad<typeof header.body, { key: number; version: string }>
    >;
    const load = await firstValueFrom(result);
    expect(load.header).toEqual(header);
    expect(read).toHaveBeenCalledTimes(1);
    expect(prepareHeader).not.toHaveBeenCalled();
    return firstValueFrom(load.reads(false));
  }

  it('prepares directly from the admitted read and route ID', async () => {
    const prepare = vi.fn(() => ({ version: header.etag }));
    expect(await resolve(prepare)).toEqual({ status: 'ready', entry: { version: header.etag } });
    expect(prepare).toHaveBeenCalledWith(17, header);
  });

  it('maps invalid preparation to an editor error without an entry', async () => {
    expect(
      await resolve(
        vi.fn(() => {
          throw new Error('Invalid version');
        }),
      ),
    ).toMatchObject({ status: 'failed', error: { operationId: null } });
  });
});
