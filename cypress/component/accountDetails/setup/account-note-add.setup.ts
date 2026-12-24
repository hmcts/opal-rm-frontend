import { getDebugNode } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { CasesAccountNoteAddFormComponent } from 'src/app/flows/cases/cases-account/cases-account-note-add/cases-account-note-add-form/cases-account-note-add-form.component';
import { AccountNoteAddStore } from 'src/app/flows/cases/cases-account/stores/account-note-add.store';
import { AccountNoteAddSelectors as S } from '../../../shared/selectors/account-note-add.selectors';
import { setupApplicantOverview } from '../applicant/applicant-overview.setup';
import { setupMinorCreditorOverview } from '../minor-creditor/minor-creditor-overview.setup';
import { setupRespondentOverview } from '../respondent/setup/respondent-overview.setup';
import { noteAccounts } from '../mocks/account-note-add.mock';

export function setupAccountNote(
  role: keyof typeof noteAccounts,
  options: { fromDetails?: boolean; owner?: number | null; maintenance?: number | null } = {},
) {
  const account = noteAccounts[role];
  const path = options.fromDetails ? account.details : account.editor;
  const owner = options.owner === undefined ? 44 : options.owner;
  const change = options.maintenance ?? null;
  switch (role) {
    case 'applicant':
      setupApplicantOverview(path, true, change, true, owner);
      break;
    case 'minor-creditor':
      setupMinorCreditorOverview(path, true, change, true, undefined, owner);
      break;
    case 'respondent':
      setupRespondentOverview(path, true, {
        view: true,
        notes: owner,
        maintenance: change === 44 ? 'owning' : undefined,
      });
      break;
  }
  cy.then(() => {
    const telemetry = TestBed.inject(AppInsightsService);
    cy.spy(telemetry, 'logException').as('exceptions');
    cy.spy(telemetry, 'logPageView').as('pageViews');
  });
}
export function seedNote(value: string) {
  cy.get(S.form).then((element) => {
    const child = getDebugNode(element[0])!.injector.get(CasesAccountNoteAddFormComponent);
    child.form.controls.note.setValue(value);
    TestBed.tick();
  });
}
export function noteStore() {
  return cy.get(S.form).then((element) => getDebugNode(element[0])!.injector.get(AccountNoteAddStore));
}
export function holdResponse() {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { pending, release };
}
