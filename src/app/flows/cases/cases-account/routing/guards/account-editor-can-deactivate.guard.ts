import type { CanDeactivateFn } from '@angular/router';
import { canDeactivateGuard } from '@hmcts/opal-frontend-common/guards/can-deactivate';
import { map } from 'rxjs';
import type { AccountEditorFacade } from '../../interfaces/account-editor-facade.interface';

export function createAccountEditorCanDeactivateGuard(
  resolve: () => Pick<AccountEditorFacade<unknown, never>, 'dirty' | 'pending' | 'phase' | 'whenSaveSettled'>,
): CanDeactivateFn<unknown> {
  return (_component, currentRoute, currentState, nextState) => {
    const state = resolve();
    const departure = { canDeactivate: () => !state.dirty() };
    const confirmDeparture = () =>
      typeof globalThis.confirm === 'function'
        ? canDeactivateGuard(departure, currentRoute, currentState, nextState) === true
        : departure.canDeactivate();

    return state.pending()
      ? state.whenSaveSettled().pipe(map(() => state.phase() !== 'terminal' && confirmDeparture()))
      : confirmDeparture();
  };
}
