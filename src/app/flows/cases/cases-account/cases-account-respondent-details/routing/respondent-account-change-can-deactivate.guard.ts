import { DOCUMENT, inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { RespondentAccountChangeStore } from '../stores/respondent-account-change.store';
import { map } from 'rxjs';

/** Account amendment uses AC5's copy; creation retains the common guard's existing warning. */
export const respondentAccountChangeCanDeactivateGuard: CanDeactivateFn<unknown> = () => {
  const state = inject(RespondentAccountChangeStore);
  const view = inject(DOCUMENT).defaultView;
  const confirmDeparture = () => {
    if (!state.dirty()) return true;
    return (
      view?.confirm(
        'WARNING: You have unsaved changes. Press Cancel to go back and save these changes, or OK to lose these changes.',
      ) ?? false
    );
  };

  return state.pending()
    ? state.whenSaveSettled().pipe(map(() => state.phase() !== 'terminal' && confirmDeparture()))
    : confirmDeparture();
};
