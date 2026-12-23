import { NOTE_COPY } from '../constants/account-note-add.constant';
import {
  APPLICANT_ACCOUNT_HEADER_MOCK,
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import {
  MINOR_CREDITOR_ACCOUNT_HEADER_MOCK,
  MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import {
  RESPONDENT_ACCOUNT_HEADER_MOCK,
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import {
  APPLICANT_ACCOUNT_ROUTE,
  MINOR_CREDITOR_ACCOUNT_ROUTE,
  ACCOUNT_NOTE_PATH,
} from 'src/app/flows/cases/cases-account/routing/cases-account-details-root.constant';
import { RESPONDENT_ACCOUNT_ROUTE } from 'src/app/flows/cases/cases-account/cases-account-respondent-details/routing/cases-account-respondent-navigation';

function account(root: string, id: number, header: object, summary: object) {
  const path = root + '/' + id;
  return { id, header, summary, details: path + '/details', editor: path + '/' + ACCOUNT_NOTE_PATH };
}
export const noteAccounts = {
  respondent: account(
    RESPONDENT_ACCOUNT_ROUTE,
    11748,
    RESPONDENT_ACCOUNT_HEADER_MOCK,
    RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
  ),
  applicant: account(
    APPLICANT_ACCOUNT_ROUTE,
    11749,
    { ...APPLICANT_ACCOUNT_HEADER_MOCK, isCreditor: false, awaitingPayout: undefined },
    APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK,
  ),
  'minor-creditor': account(
    MINOR_CREDITOR_ACCOUNT_ROUTE,
    11751,
    { ...MINOR_CREDITOR_ACCOUNT_HEADER_MOCK, partyId: undefined },
    MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK,
  ),
};
export const savedNote = {
  note_id: '101',
  posted_by: 'TEST',
  posted_by_name: 'Synthetic',
  posted_date: '2026-12-21T00:00:00Z',
};
export const readFailure = { statusCode: 503, body: { retriable: true, operation_id: 'NOTE-READ' } };
export const writeFailure = { retriable: true, operation_id: 'NOTE-WRITE' };
export const writeConflict = {
  statusCode: 409,
  headers: { 'content-type': 'application/problem+json' },
  body: { ...writeFailure, status: 409, title: 'There was a problem', detail: NOTE_COPY.conflict },
};
