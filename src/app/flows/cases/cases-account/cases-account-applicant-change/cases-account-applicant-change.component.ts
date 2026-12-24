import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CasesApplicantIndividualFormComponent } from '../../components/cases-applicant-individual-form/cases-applicant-individual-form.component';
import { CasesApplicantOrganisationFormComponent } from '../../components/cases-applicant-organisation-form/cases-applicant-organisation-form.component';
import { AccountEditorBaseComponent } from '../components/abstract/account-editor-base/account-editor-base.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import { AccountEditorShellComponent } from '../components/account-editor-shell/account-editor-shell.component';
import { APPLICANT_ACCOUNT_ROUTE, APPLICANT_ACCOUNT_TAB } from '../routing/cases-account-details-root.constant';
import { ApplicantAccountChangeStore } from '../cases-account-applicant-details/stores/applicant-account-change.store';
import type { ApplicantAccountChangeEntry } from '../cases-account-applicant-details/types/applicant-account-change-entry.type';
import type { ApplicantAccountChangeForm } from '../cases-account-applicant-details/types/applicant-account-change-form.type';
import { APPLICANT_CHANGE_SECTIONS } from '../cases-account-applicant-details/routing/applicant-change-sections.constant';
@Component({
  selector: 'app-cases-account-applicant-change',
  imports: [
    CasesApplicantIndividualFormComponent,
    CasesApplicantOrganisationFormComponent,
    AccountEditorShellComponent,
  ],
  templateUrl: './cases-account-applicant-change.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountApplicantChangeComponent extends AccountEditorBaseComponent<
  ApplicantAccountChangeEntry,
  ApplicantAccountChangeForm
> {
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.applicantUpdated;

  public constructor() {
    const state = inject(ApplicantAccountChangeStore);
    super(state, {
      dataKey: 'applicantChange',
      accountRoute: APPLICANT_ACCOUNT_ROUTE,
      returnTab: APPLICANT_ACCOUNT_TAB,
      navigationInfo: { returnTab: APPLICANT_ACCOUNT_TAB },
      alertId: 'applicant-change-error',
      sectionTarget: (fragment) => {
        const kind = state.entry()!.kind;
        let section =
          Object.values(APPLICANT_CHANGE_SECTIONS).find((candidate) => candidate === fragment) ??
          APPLICANT_CHANGE_SECTIONS.party;
        if (
          kind === 'organisation' &&
          (section === APPLICANT_CHANGE_SECTIONS.thirdParty || section === APPLICANT_CHANGE_SECTIONS.restrictions)
        )
          section = APPLICANT_CHANGE_SECTIONS.party;
        return `#create_casefile_applicant_${kind}_${section.replaceAll('-', '_')}`;
      },
    });
  }
}
