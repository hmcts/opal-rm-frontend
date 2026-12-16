import type { CasesUnavailableCountry } from '../interfaces/cases-unavailable-country.interface';
export type CasesApplicantFormContext =
  | { kind: 'creation' }
  | {
      kind: 'account';
      caption: string;
      age: number | null;
      bankingVisible: boolean;
      unavailableCountries: { main?: CasesUnavailableCountry; thirdParty?: CasesUnavailableCountry };
    };
