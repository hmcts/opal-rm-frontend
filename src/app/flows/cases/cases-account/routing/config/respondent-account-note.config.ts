import { map } from 'rxjs';
import type { AccountNoteConfig } from '../interfaces/account-note-config.interface';
import { noteHeader } from '../resolvers/account-note-add.resolver';
import { accountDisplayName } from '../../cases-account-respondent-details/utils/respondent-account-display';
import { RESPONDENT_ACTION_TABS } from '../constants/respondent-account-tabs.constant';
import {
  RESPONDENT_ACCOUNT_ID_PARAM,
  RESPONDENT_ACCOUNT_ROUTE,
} from '../constants/cases-account-routing-paths.constant';
import { RESPONDENT_ACTION_CANCEL_INFO } from '../constants/respondent-action-cancel-info.constant';

export const respondentNote: AccountNoteConfig = {
  action: 'note',
  entity: 'note',
  recordType: 'respondent account',
  idParam: RESPONDENT_ACCOUNT_ID_PARAM,
  accountRoute: RESPONDENT_ACCOUNT_ROUTE,
  tabs: RESPONDENT_ACTION_TABS,
  navigationInfo: RESPONDENT_ACTION_CANCEL_INFO,
  header: (service, id) =>
    service
      .getRespondentAccountHeaderSummary(id)
      .pipe(map((read) => noteHeader(read, read.body.respondentAccountId, accountDisplayName(read.body.name)))),
};
