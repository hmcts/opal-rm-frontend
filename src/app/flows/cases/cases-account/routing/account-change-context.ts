import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, RedirectCommand, Router, UrlTree } from '@angular/router';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { map, of, type Observable } from 'rxjs';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountChangePermissionConfig } from '../interfaces/account-change-permission-config.interface';
import { AccountDetailsReadService, type AccountDetailsReadResult } from '../services/account-details-read.service';
import type { AccountDetailsRead } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import {
  canViewAccountDetails,
  getAccountMaintenanceAccess,
  getAccountNoteAccess,
} from '../utils/account-details-access';

type Admission<Header> = AccountDetailsReadResult<Header> | { status: 'denied'; target: UrlTree; local: boolean };

/** Capture dependencies at setup and one user snapshot per admission, including a conflict refresh. */
export function createAccountAdmission<Header extends { businessUnitId: number }>(
  config: AccountChangePermissionConfig<Header>,
) {
  const router = inject(Router);
  const permissions = inject(PermissionsService);
  const global = inject(GlobalStore);
  const maintenance = inject(OpalMaintenanceService);
  const reads = inject(AccountDetailsReadService);
  const note = config.action === 'note';
  const access = note ? getAccountNoteAccess : getAccountMaintenanceAccess;
  const denied = {
    status: 'denied',
    target: router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied]),
    local: false,
  } as const;
  return (id: number): Observable<Admission<Header>> => {
    const user = global.userState();
    if (!canViewAccountDetails(permissions, user)) return of(denied);
    return reads
      .read(() => config.header(maintenance, id))
      .pipe(
        map((result): Admission<Header> => {
          if (result.status !== 'success') return result;
          const grant = access(permissions, user, result.value.body.businessUnitId);
          if (grant === 'allowed') return result;
          if (grant === 'hidden') return denied;
          const target = router.createUrlTree([
            config.accountRoute,
            id,
            config.entity,
            note ? 'add' : 'change',
            'permission-denied',
          ]);
          return { status: 'denied', target, local: true };
        }),
      );
  };
}

export function readAccountChangeContext<Header extends { businessUnitId: number }>(
  config: AccountChangePermissionConfig<Header>,
  route: ActivatedRouteSnapshot,
): Observable<AccountDetailsRead<Header> | UrlTree | RedirectCommand | null> {
  const global = inject(GlobalStore);
  return createAccountAdmission(config)(accountChangeRouteId(route, config.idParam)).pipe(
    map((result) => {
      if (result.status === 'success') return result.value;
      if (result.status === 'denied') {
        const origin = config.noteOrigin;
        // Resolver redirects drop history state unless it is supplied again.
        return result.local && origin
          ? new RedirectCommand(result.target, { state: origin, info: origin })
          : result.target;
      }
      if (result.status === 'failed') global.setBannerError({ ...GLOBAL_ERROR_STATE, ...result.error, error: true });
      return null;
    }),
  );
}

// Only a history traversal may restore state. Fresh loads can also carry stale browser state.
export function accountActionOrigin(tabs: readonly string[]): string | undefined {
  const navigation = inject(Router).currentNavigation();
  const info = navigation?.trigger === 'popstate' ? navigation.extras.state : navigation?.extras.info;
  if (!info || typeof info !== 'object' || !('returnTab' in info)) return undefined;
  const tab = info.returnTab;
  return typeof tab === 'string' && tabs.includes(tab) ? tab : undefined;
}

export function accountChangeRouteId(route: ActivatedRouteSnapshot, idParam: string): number {
  let accountRoute: ActivatedRouteSnapshot | null = route;
  while (accountRoute && !accountRoute.paramMap.has(idParam)) accountRoute = accountRoute.parent;
  return Number(accountRoute?.paramMap.get(idParam));
}
