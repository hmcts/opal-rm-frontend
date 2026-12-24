import { inject } from '@angular/core';
import { createAccountEditorResolver } from './account-editor.resolver';
import { AuthorityChangeMapperService } from '../../cases-account-respondent-details/services/authority-change-mapper.service';
import { AUTHORITY_TAB } from '../constants/respondent-account-tabs.constant';
import {
  RESPONDENT_ACCOUNT_ID_PARAM,
  RESPONDENT_ACCOUNT_ROUTE,
} from '../constants/cases-account-routing-paths.constant';

export const authorityChangeResolver = createAccountEditorResolver(() => {
  const mapper = inject(AuthorityChangeMapperService);
  return {
    admission: {
      idParam: RESPONDENT_ACCOUNT_ID_PARAM,
      accountRoute: RESPONDENT_ACCOUNT_ROUTE,
      entity: AUTHORITY_TAB,
      header: (service, id) => service.getRespondentAccountHeaderSummary(id),
    },
    readDetails: (service, header) => service.getAuthorityDetails(header.respondentAccountId),
    readReferenceData: (service, header) => service.getCurrentCentralAuthorities(header.businessUnitId),
    prepare: (id, header, details, list) => mapper.toEntry(id, header, details, list),
  };
});
