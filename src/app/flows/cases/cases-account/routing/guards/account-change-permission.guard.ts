import { type CanActivateFn, RedirectCommand, UrlTree } from '@angular/router';
import { map } from 'rxjs';
import type { AccountChangePermissionConfig } from '../interfaces/account-change-permission-config.interface';
import { readAccountChangeContext } from '../account-change-context';

export function createAccountChangePermissionGuard(config: AccountChangePermissionConfig): CanActivateFn {
  return (route) =>
    readAccountChangeContext(config, route).pipe(
      map((context) => (context instanceof UrlTree || context instanceof RedirectCommand ? context : context !== null)),
    );
}
