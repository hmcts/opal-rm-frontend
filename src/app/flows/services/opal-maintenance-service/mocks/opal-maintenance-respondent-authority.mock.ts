import type { RespondentAccountAuthority } from '../interfaces/opal-maintenance-respondent-authority.interface';

export const RESPONDENT_AUTHORITY_MOCKS = {
  populated: {
    respondentAccountId: 11748,
    authority: {
      centralAuthorityId: 301,
      centralAuthorityName: 'Synthetic Central Authority',
      remoReference: 'SYN-REMO-001',
      centralAuthorityReference: 'SYN-CA-002',
    },
  },
  partial: {
    respondentAccountId: 11748,
    authority: { centralAuthorityId: 301, centralAuthorityName: 'Synthetic Central Authority' },
  },
  none: { respondentAccountId: 11748, authority: { centralAuthorityId: null } },
  retainedReferences: {
    respondentAccountId: 11748,
    authority: {
      centralAuthorityId: null,
      remoReference: 'SYN-RETAINED-001',
      centralAuthorityReference: 'SYN-RETAINED-002',
    },
  },
} satisfies Record<string, RespondentAccountAuthority>;
