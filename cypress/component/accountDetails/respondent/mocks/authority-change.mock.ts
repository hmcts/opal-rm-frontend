import { CURRENT_AUTHORITIES_MOCK } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-current-authorities.mock';
import { RESPONDENT_AUTHORITY_MOCKS } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';

const selected = RESPONDENT_AUTHORITY_MOCKS.populated.authority;
export const authorityList = [
  {
    ...CURRENT_AUTHORITIES_MOCK.refData[0],
    major_creditor_id: selected.centralAuthorityId,
    name: selected.centralAuthorityName,
  },
  {
    ...CURRENT_AUTHORITIES_MOCK.refData[0],
    major_creditor_id: 302,
    major_creditor_code: '0456',
    name: 'Alternative Authority',
  },
];
