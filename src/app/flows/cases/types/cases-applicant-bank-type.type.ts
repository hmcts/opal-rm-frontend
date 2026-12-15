import type { CASES_APPLICANT_BANK_TYPES } from '../constants/cases-applicant-bank-types.constant';

export type CasesApplicantBankType = (typeof CASES_APPLICANT_BANK_TYPES)[keyof typeof CASES_APPLICANT_BANK_TYPES];
