import { DOCUMENT, inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { RespondentAccountChangeStore } from '../stores/respondent-account-change.store';

/** Account amendment uses AC5's copy; creation retains the common guard's existing warning. */
export const respondentAccountChangeCanDeactivateGuard: CanDeactivateFn<unknown> = () => {
  const state = inject(RespondentAccountChangeStore);
  if (!state.dirty()) return true;
  return (
    inject(DOCUMENT).defaultView?.confirm(
      'WARNING: You have unsaved changes. Press Cancel to go back and save these changes, or OK to lose these changes.',
    ) ?? false
  );
};
