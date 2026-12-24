import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routing as commonRouting } from '@hmcts/opal-frontend-common/pages';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { of } from 'rxjs';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService, type AccountDetailsReadResult } from '../../services/account-details-read.service';
import { createAccountChangePermissionGuard } from './account-change-permission.guard';

@Component({ template: 'Editor destination' })
class EditorPage {}

describe('shared Account Details Change guard', () => {
  function setup(result: AccountDetailsReadResult<{ businessUnitId: number }>) {
    const header = vi.fn(() => of({ body: { businessUnitId: 44 }, etag: '"v1"' }));
    const guard = createAccountChangePermissionGuard({
      idParam: 'customAccountId',
      accountRoute: '/accounts',
      entity: 'party',
      header: (maintenance, id) => maintenance.getRespondentAccountHeaderSummary(id),
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'accounts/:customAccountId',
            children: [
              { path: 'party/change', component: EditorPage, canActivate: [guard] },
              { path: 'party/change/permission-denied', component: EditorPage },
            ],
          },
          commonRouting.find((route) => route.path === 'error/permission-denied')!,
        ]),
        { provide: OpalMaintenanceService, useValue: { getRespondentAccountHeaderSummary: header } },
        {
          provide: AccountDetailsReadService,
          useValue: {
            read: (request: () => unknown) => {
              request();
              return of(result);
            },
          },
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
    TestBed.inject(GlobalStore).setUserState(structuredClone(OPAL_USER_STATE_MOCK));
    return header;
  }

  it('reads the ID named by its feature configuration before opening the destination', async () => {
    const header = setup({ status: 'success', value: { body: { businessUnitId: 44 }, etag: '"v1"' } });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/accounts/731/party/change');
    expect(header).toHaveBeenCalledWith(731);
    expect(harness.routeNativeElement?.textContent).toContain('Editor destination');
  });

  it('redirects to Permission Denied without reading the Header when view permission is missing', async () => {
    const header = setup({ status: 'success', value: { body: { businessUnitId: 44 }, etag: '"v1"' } });
    vi.spyOn(TestBed.inject(PermissionsService), 'getUniquePermissions').mockReturnValue([]);
    const harness = await RouterTestingHarness.create('/accounts/731/party/change');

    expect(TestBed.inject(Router).url).toBe('/error/permission-denied');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('You do not have permission for this');
    expect(header).not.toHaveBeenCalled();
  });

  it('keeps the maintenance-specific denial path for an out-of-unit grant', async () => {
    setup({ status: 'success', value: { body: { businessUnitId: 93 }, etag: '"1"' } });
    vi.spyOn(TestBed.inject(PermissionsService), 'hasBusinessUnitPermissionAccess').mockReturnValue(false);
    await RouterTestingHarness.create('/accounts/731/party/change');
    expect(TestBed.inject(Router).url).toBe('/accounts/731/party/change/permission-denied');
  });

  it('cancels failed setup and preserves the operation code for another selection', async () => {
    setup({
      status: 'failed',
      error: { title: 'There was a problem', message: 'Try again', operationId: 'SETUP-ERROR' },
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/accounts/731/party/change');
    expect(harness.routeNativeElement).toBeNull();
    expect(TestBed.inject(GlobalStore).bannerError()).toMatchObject({
      error: true,
      message: 'Try again',
      operationId: 'SETUP-ERROR',
    });
  });
});
