import { accountDate } from '../../utils/account-details-date';
import { accountDetailsRow as row, accountDetailsAddressRow as addressRow } from '../../utils/account-details-rows';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AccountDetailsSummaryCardComponent } from '../../components/account-details-summary-card/account-details-summary-card.component';
import type { RespondentAccountParty } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { RESPONDENT_ACCOUNT_ROUTE } from '../../routing/constants/cases-account-routing-paths.constant';
import { RESPONDENT_CHANGE_SECTIONS } from '../../routing/constants/respondent-change-sections.constant';
import { accountDisplayName } from '../utils/respondent-account-display';

@Component({
  selector: 'app-cases-account-respondent-details-respondent-tab',
  imports: [AccountDetailsSummaryCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cases-account-respondent-details-respondent-tab.component.html',
})
export class CasesAccountRespondentDetailsRespondentTabComponent {
  protected readonly firstSection = RESPONDENT_CHANGE_SECTIONS.party;
  protected readonly changeRoute = computed(() => [
    RESPONDENT_ACCOUNT_ROUTE,
    this.party().respondentAccountId,
    'respondent',
    'change',
    ...(this.changeAccess() === 'denied' ? ['permission-denied'] : []),
  ]);

  protected readonly cards = computed(() => {
    const party = this.party();
    const { thirdParty, employment } = party;
    const sections = RESPONDENT_CHANGE_SECTIONS;
    const date = accountDate(party.dateOfBirth);
    const dob = date && party.age !== undefined ? `${date} (Age ${party.age})` : date;
    const aliases = [...(party.aliases ?? [])].sort((a, b) => a.sequence - b.sequence);

    return [
      {
        section: sections.party,
        title: 'Respondent details',
        rows: [
          row('Title', party.name.title),
          row('First names', party.name.forenames),
          row('Last name', party.name.surname),
          row('Aliases', ...aliases.map(accountDisplayName)),
          row('Date of birth', dob),
          row('UK National Insurance number', party.nationalInsuranceNumber),
          row('Other personal information', party.otherPersonalInformation),
        ],
      },
      {
        section: sections.contact,
        title: 'Contact details',
        rows: [
          row('Main email address', party.mainEmail),
          row('Other email address', party.otherEmail),
          row('Main telephone number', party.mainTelephone),
          row('Other telephone number', party.otherTelephone),
          addressRow(party.address),
        ],
      },
      {
        section: sections.thirdParty,
        title: 'Third party details',
        rows: thirdParty
          ? [
              row('Third party name', thirdParty.name),
              row('Relationship to respondent', thirdParty.relationship),
              row('Reference', thirdParty.reference),
              addressRow(thirdParty.address),
            ]
          : [],
      },
      {
        section: sections.employment,
        title: 'Employer details',
        rows: employment
          ? [
              row('Employer name', employment.name),
              row('Employee reference', employment.reference),
              row('Employer email', employment.email),
              row('Employer telephone', employment.telephone),
              addressRow(employment.address),
            ]
          : [],
      },
      {
        section: sections.restrictions,
        title: 'Restrictions',
        rows: [
          row('Restrict personal information', party.restricted ? 'Yes' : 'No'),
          ...(party.restricted ? [row('Reason for restriction', party.restrictionReason)] : []),
        ],
      },
    ];
  });

  readonly party = input.required<RespondentAccountParty>();
  readonly changeAccess = input.required<'hidden' | 'allowed' | 'denied'>();
}
