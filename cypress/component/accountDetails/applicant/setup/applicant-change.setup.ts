import { APPLICANT_ACCOUNT_HEADER_MOCK as header } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { APPLICANT_EDIT_DETAILS_MOCK } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { APPLICANT_EDIT_COUNTRIES_MOCK } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import type { ApplicantAccountDetails } from 'src/app/flows/cases/services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import { APPLICANT_ACCOUNT_ROUTE } from 'src/app/flows/cases/cases-account/routing/cases-account-details-root.constant';
import { setupApplicantOverview } from '../applicant-overview.setup';
export const applicantChangePath = `${APPLICANT_ACCOUNT_ROUTE}/${header.applicantAccountId}/applicant/change`;
export const applicantChangeApi = `/opal-maintenance-service/applicant-accounts/${header.applicantAccountId}`;
export function interceptApplicantEditor(body: ApplicantAccountDetails = APPLICANT_EDIT_DETAILS_MOCK): void {
  cy.intercept('GET', applicantChangeApi + '/header-summary', {
    body: { ...header, kind: body.kind, name: body.name },
    headers: { ETag: '"original"' },
  }).as('editHeader');
  cy.intercept('GET', applicantChangeApi, { body, headers: { ETag: '"original"' } }).as('editDetails');
  cy.intercept('GET', '/opal-maintenance-service/countries*', { body: APPLICANT_EDIT_COUNTRIES_MOCK }).as(
    'editCountries',
  );
}
export function setupApplicantChange(
  options: {
    body?: ApplicantAccountDetails;
    fragment?: string;
    maintenanceUnit?: number | null;
    release?: boolean | 'unresolved';
    view?: boolean;
  } = {},
) {
  interceptApplicantEditor(options.body);
  return setupApplicantOverview(
    applicantChangePath + '#' + (options.fragment ?? 'party-details'),
    options.release ?? true,
    options.maintenanceUnit === undefined ? 44 : options.maintenanceUnit,
    options.view ?? true,
  );
}
