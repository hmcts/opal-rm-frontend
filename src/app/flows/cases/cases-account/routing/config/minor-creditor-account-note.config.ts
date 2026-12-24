import { map } from 'rxjs';
import type { AccountNoteConfig } from '../interfaces/account-note-config.interface';
import { noteHeader } from '../resolvers/account-note-add.resolver';
import {
  MINOR_CREDITOR_ACCOUNT_ID_PARAM,
  MINOR_CREDITOR_ACCOUNT_ROUTE,
  MINOR_CREDITOR_ACCOUNT_TAB,
} from '../constants/cases-account-routing-paths.constant';
import { minorCreditorAccountDisplayName } from '../../cases-account-minor-creditor-details/utils/minor-creditor-account-display';

export const minorCreditorNote: AccountNoteConfig = {
  action: 'note',
  entity: 'note',
  recordType: 'minor creditor account',
  idParam: MINOR_CREDITOR_ACCOUNT_ID_PARAM,
  accountRoute: MINOR_CREDITOR_ACCOUNT_ROUTE,
  tabs: [MINOR_CREDITOR_ACCOUNT_TAB],
  navigationInfo: {},
  header: (service, id) =>
    service
      .getMinorCreditorAccountHeaderSummary(id)
      .pipe(map((read) => noteHeader(read, read.body.creditorAccountId, minorCreditorAccountDisplayName(read.body)))),
};
