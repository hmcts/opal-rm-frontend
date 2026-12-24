import { map } from 'rxjs';
import type { AccountNoteConfig } from '../interfaces/account-note-config.interface';
import { noteHeader } from '../resolvers/account-note-add.resolver';
import {
  APPLICANT_ACCOUNT_ID_PARAM,
  APPLICANT_ACCOUNT_ROUTE,
  APPLICANT_ACCOUNT_TAB,
} from '../constants/cases-account-routing-paths.constant';
import { applicantAccountDisplayName } from '../../cases-account-applicant-details/utils/applicant-account-display';

export const applicantNote: AccountNoteConfig = {
  action: 'note',
  entity: 'note',
  recordType: 'applicant account',
  idParam: APPLICANT_ACCOUNT_ID_PARAM,
  accountRoute: APPLICANT_ACCOUNT_ROUTE,
  tabs: [APPLICANT_ACCOUNT_TAB],
  navigationInfo: {},
  header: (service, id) =>
    service
      .getApplicantAccountHeaderSummary(id)
      .pipe(
        map((read) =>
          noteHeader(
            read,
            read.body.applicantAccountId,
            applicantAccountDisplayName(read.body.name, read.body.kind === 'organisation'),
          ),
        ),
      ),
};
