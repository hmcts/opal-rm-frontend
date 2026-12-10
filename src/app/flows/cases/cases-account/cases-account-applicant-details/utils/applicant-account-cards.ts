import type { ApplicantAccountDetails } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import { accountDate } from '../../utils/account-details-date';
import { accountDetailsRow as row, accountDetailsAddressRow as addressRow } from '../../utils/account-details-rows';
import type { ApplicantAccountCard } from '../interfaces/applicant-account-card.interface';
import { APPLICANT_CHANGE_SECTIONS as sections } from '../routing/applicant-change-sections.constant';
import { applicantAccountDisplayName } from './applicant-account-display';

function bankCard(bank: ApplicantAccountDetails['bank']): ApplicantAccountCard {
  const card = { section: sections.bank, title: 'Bank details' };
  if (!bank)
    return {
      ...card,
      rows: [],
      canChange: false,
      message: 'You do not have permission to view bank details on this account',
    };
  const rows = [row('Type of bank account', bank.type)];
  if (bank.type === 'UK bank account')
    rows.push(
      row('Name on account', bank.nameOnAccount),
      row('Sort code', bank.sortCode),
      row('Account number', bank.accountNumber),
      row('Payment reference', bank.paymentReference),
    );
  if (bank.type === 'Non-UK bank account')
    rows.push(
      row('Name on account', bank.nameOnAccount),
      row('BIC or SWIFT code', bank.bic),
      row('IBAN', bank.iban),
      row('Payment reference', bank.paymentReference),
      row('Bank name', bank.bankName),
      row('Branch code or sort code', bank.branchCode),
      row('Account number', bank.accountNumber),
    );
  return { ...card, rows, canChange: true };
}

function restriction(restricted: boolean | null | undefined): string | null {
  if (restricted == null) return null;
  return restricted ? 'Yes' : 'No';
}

export function applicantAccountCards(details: ApplicantAccountDetails): ApplicantAccountCard[] {
  const individual = details.kind === 'individual';
  const date = accountDate(details.dateOfBirth);
  const birth = date && details.age != null ? date + ' (Age ' + details.age + ')' : date;
  const aliases = [...(details.aliases ?? [])].sort((a, b) => a.sequence - b.sequence);
  const identity = individual
    ? [
        row('Title', details.name.title),
        row('First names', details.name.forenames),
        row('Last name', details.name.surname),
        row('Aliases', ...aliases.map((alias) => applicantAccountDisplayName(alias))),
        row('Date of birth', birth),
      ]
    : [
        row('Organisation name', details.name.organisationName),
        row('Foreign authority reference', details.foreignAuthorityReference),
      ];
  const cards: ApplicantAccountCard[] = [
    { section: sections.party, title: 'Applicant details', rows: identity, canChange: true },
    {
      section: sections.contact,
      title: 'Contact details',
      canChange: true,
      rows: [
        row('Main email address', details.mainEmail),
        row('Other email address', details.otherEmail),
        row('Main telephone number', details.mainTelephone),
        row('Other telephone number', details.otherTelephone),
        addressRow(details.address),
      ],
    },
  ];
  if (individual) {
    const thirdParty = details.thirdParty;
    cards.push({
      section: sections.thirdParty,
      title: 'Third party details',
      canChange: true,
      rows: thirdParty
        ? [
            row('Third party name', thirdParty.name),
            row('Relationship to applicant', thirdParty.relationship),
            row('Reference', thirdParty.reference),
            addressRow(thirdParty.address),
          ]
        : [],
    });
  }
  cards.push(bankCard(details.bank));
  if (individual)
    cards.push({
      section: sections.restrictions,
      title: 'Restrictions',
      canChange: true,
      rows: [
        row('Restrict personal information', restriction(details.restricted)),
        ...(details.restricted ? [row('Reason for restriction', details.restrictionReason)] : []),
      ],
    });
  return cards;
}
