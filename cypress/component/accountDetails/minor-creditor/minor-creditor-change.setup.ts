import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as details } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { APPLICANT_EDIT_COUNTRIES_MOCK } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import type { MinorCreditorAccountDetails } from 'src/app/flows/cases/services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-details.interface';
import { detailsPath, setupMinorCreditorOverview } from './minor-creditor-overview.setup';

export const creditorApi = '/opal-maintenance-service/minor-creditor-accounts/' + header.creditorAccountId;
export const changePath = detailsPath.replace('/details', '/creditor/change');
export const creditorEditorDetails: MinorCreditorAccountDetails = {
  ...details,
  address: { ...details.address, countryId: 826, country: 'United Kingdom' },
};
export function interceptCountries() {
  cy.intercept('GET', '/opal-maintenance-service/countries*', { body: APPLICANT_EDIT_COUNTRIES_MOCK }).as('countries');
}
export const owner = 9;
export function setupCreditorChange(
  options: {
    body?: MinorCreditorAccountDetails;
    bankUnit?: number;
    maintenance?: number | null;
    release?: boolean | 'unresolved';
    canSearch?: boolean;
  } = {},
) {
  const body = options.body ?? creditorEditorDetails;
  const headers = { ETag: '"7"' };
  cy.intercept('GET', creditorApi + '/header-summary', {
    body: { ...header, businessUnitId: owner, kind: body.kind, name: body.name },
    headers,
  }).as('editorHeader');
  cy.intercept('GET', creditorApi, { body, headers }).as('editorDetails');
  interceptCountries();
  return setupMinorCreditorOverview(
    changePath,
    options.release,
    options.maintenance === undefined ? owner : options.maintenance,
    options.canSearch,
    options.bankUnit,
  );
}
