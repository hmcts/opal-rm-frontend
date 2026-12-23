import type { RespondentAccountAuthority } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-authority.interface';
import { accountDetailsRow } from '../../utils/account-details-rows';

export function respondentAuthorityRows({ authority }: RespondentAccountAuthority) {
  const selected = authority.centralAuthorityId !== null;
  return [
    accountDetailsRow('REMO reference', selected ? authority.remoReference : null),
    accountDetailsRow('Central authority’s reference', selected ? authority.centralAuthorityReference : null),
    accountDetailsRow('Central authority name', selected ? authority.centralAuthorityName : null),
  ];
}
