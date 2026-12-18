import type { CasesUnavailableCountry } from '../../../interfaces/cases-unavailable-country.interface';

export interface CasesMinorCreditorAccountContext {
  caption: string;
  unavailableCountry?: CasesUnavailableCountry;
  banking:
    | { access: 'editable'; originalNonUkNumber: string | null }
    | { access: 'withheld'; label: 'UK bank account' | 'Non-UK bank account' }
    | { access: 'none'; label: 'None or not applicable' };
}
