import type { IOpalMaintenanceCountryReferenceDataResponse } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-country-reference-data-response.interface';
import { inject } from '@angular/core';
import type { ApplicantAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import type { ApplicantAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import { createAccountEditorResolver, readEditorCountries } from './account-editor.resolver';
import { APPLICANT_ACCOUNT_ID_PARAM, APPLICANT_ACCOUNT_ROUTE } from '../constants/cases-account-routing-paths.constant';
import type { ApplicantAccountChangeEntry } from '../../cases-account-applicant-details/types/applicant-account-change-entry.type';
import { ApplicantAccountChangeMapperService } from '../../cases-account-applicant-details/services/applicant-account-change-mapper.service';
export const applicantAccountChangeResolver = createAccountEditorResolver<
  ApplicantAccountHeaderSummary,
  ApplicantAccountDetails,
  ApplicantAccountChangeEntry,
  IOpalMaintenanceCountryReferenceDataResponse
>(() => {
  const mapper = inject(ApplicantAccountChangeMapperService);
  return {
    admission: {
      idParam: APPLICANT_ACCOUNT_ID_PARAM,
      accountRoute: APPLICANT_ACCOUNT_ROUTE,
      entity: 'applicant',
      header: (maintenance, id) => maintenance.getApplicantAccountHeaderSummary(id),
    },
    readReferenceData: readEditorCountries,
    readDetails: (maintenance, header) => maintenance.getApplicantAccountDetails(header.applicantAccountId, header),
    prepare: (_id, header, details, countries) => mapper.toEntry(header, details, countries),
  };
});
