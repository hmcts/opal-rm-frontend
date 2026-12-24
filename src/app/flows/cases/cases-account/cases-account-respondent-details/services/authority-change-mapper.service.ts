import { Injectable } from '@angular/core';
import { centralAuthorityOptions } from '../../../components/cases-central-authority-form/central-authority-options';
import { CASES_CENTRAL_AUTHORITY_FIELD_NAMES as fields } from '../../../components/cases-central-authority-form/constants/cases-central-authority-field-names.constant';
import type { AuthorityEditData } from '../../../components/cases-central-authority-form/interfaces/cases-central-authority-form-data.interface';
import type { AuthorityPatchRequest } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-authority-patch-request.interface';
import type { IOpalMaintenanceMajorCreditorReferenceDataResponse } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-major-creditor-reference-data-response.interface';
import type {
  RespondentAccountRead,
  RespondentAccountHeaderSummary,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import type { RespondentAccountAuthority } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-authority.interface';
import type { AuthorityChangeEntry } from '../interfaces/authority-change-entry.interface';

function currentOptions(lookup: IOpalMaintenanceMajorCreditorReferenceDataResponse, unit: number) {
  if (!Array.isArray(lookup.refData)) throw new Error('Invalid authority list');
  const records = lookup.refData.filter(
    (record) => record.business_unit_id === unit && record.active === true && record.central_authority === true,
  );
  for (const record of records) {
    if (
      !Number.isSafeInteger(record.major_creditor_id) ||
      record.major_creditor_id < 1 ||
      !record.major_creditor_code?.trim() ||
      !record.name?.trim()
    ) {
      throw new Error('Invalid central authority');
    }
  }
  const items = centralAuthorityOptions(records);
  const eligible = new Set(items.map((item) => item.value));
  const labels = new Set(items.map((item) => item.name.trim().toLowerCase()));
  if (eligible.size !== items.length || labels.size !== items.length) throw new Error('Ambiguous authority list');
  return { items, eligible };
}

@Injectable()
export class AuthorityChangeMapperService {
  public toEntry(
    accountId: number,
    header: RespondentAccountHeaderSummary,
    read: RespondentAccountRead<RespondentAccountAuthority>,
    lookup: IOpalMaintenanceMajorCreditorReferenceDataResponse,
  ): Omit<AuthorityChangeEntry, 'key'> {
    if (header.respondentAccountId !== accountId || read.body.respondentAccountId !== accountId || !read.etag?.trim()) {
      throw new Error('Invalid authority edit context');
    }
    const { items, eligible } = currentOptions(lookup, header.businessUnitId);
    const { authority } = read.body;
    const id = authority.centralAuthorityId;
    if (id !== null && !eligible.has(id)) {
      items.push({ value: id, name: `${authority.centralAuthorityName} (unavailable)`, active: false });
    }
    return {
      header,
      etag: read.etag,
      items,
      eligible,
      form: {
        [fields.remoReference]: authority.remoReference ?? null,
        [fields.centralAuthorityReference]: authority.centralAuthorityReference ?? null,
        [fields.majorCreditorId]: id,
      },
    };
  }

  public toRequest(entry: AuthorityChangeEntry, form: AuthorityEditData): AuthorityPatchRequest {
    const id = form[fields.majorCreditorId];
    const invalid =
      id === null ? entry.form[fields.majorCreditorId] !== null && !form.authorityCleared : !entry.eligible.has(id);
    if (invalid) throw new Error('Invalid authority selection');
    return {
      authority: {
        central_authority_id: id === null ? null : String(id),
        remo_reference: form[fields.remoReference]?.trim() || null,
        ca_reference: form[fields.centralAuthorityReference]?.trim() || null,
      },
    };
  }
}
