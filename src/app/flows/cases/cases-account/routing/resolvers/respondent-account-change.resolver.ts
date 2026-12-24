import { inject } from '@angular/core';
import { createAccountEditorResolver, readEditorCountries } from './account-editor.resolver';
import { RespondentAccountChangeMapperService } from '../../cases-account-respondent-details/services/respondent-account-change-mapper.service';
import {
  RESPONDENT_ACCOUNT_ID_PARAM,
  RESPONDENT_ACCOUNT_ROUTE,
} from '../constants/cases-account-routing-paths.constant';

export const respondentAccountChangeResolver = createAccountEditorResolver(() => {
  const mapper = inject(RespondentAccountChangeMapperService);
  return {
    admission: {
      idParam: RESPONDENT_ACCOUNT_ID_PARAM,
      accountRoute: RESPONDENT_ACCOUNT_ROUTE,
      entity: 'respondent',
      header: (service, id) => service.getRespondentAccountHeaderSummary(id),
    },
    readReferenceData: readEditorCountries,
    readDetails: (service, header) =>
      service.getRespondentDetails(header.respondentAccountId, header.respondentAccountPartyId),
    prepare: (_accountId, header, party, countries) => mapper.toEntry(header, party, countries),
  };
});
