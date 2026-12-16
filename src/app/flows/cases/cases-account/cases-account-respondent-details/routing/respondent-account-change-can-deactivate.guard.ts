import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { canDeactivateGuard } from '@hmcts/opal-frontend-common/guards/can-deactivate';
import { map } from 'rxjs';
import { RespondentAccountChangeStore } from '../stores/respondent-account-change.store';

export const respondentAccountChangeCanDeactivateGuard: CanDeactivateFn<unknown> = (
  _component,
  currentRoute,
  currentState,
  nextState,
) => {
  const state = inject(RespondentAccountChangeStore);
  const departure = { canDeactivate: () => !state.dirty() };
  const confirmDeparture = () =>
    typeof globalThis.confirm === 'function'
      ? canDeactivateGuard(departure, currentRoute, currentState, nextState) === true
      : departure.canDeactivate();

  return state.pending()
    ? state.whenSaveSettled().pipe(map(() => state.phase() !== 'terminal' && confirmDeparture()))
    : confirmDeparture();
};
