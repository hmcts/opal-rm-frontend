export interface MinorCreditorAccountPatchRequest {
  minor_creditor_details: {
    party_id: string;
    party_details: {
      organisation: boolean;
      individual_details: { title: string | null; forenames: string; surname: string } | null;
      organisation_details: { organisation_name: string } | null;
    };
    address_details: {
      address_line_1: string;
      address_line_2: string | null;
      address_line_3: string | null;
      address_line_4: string | null;
      address_line_5: string | null;
      postcode: string | null;
      country_id: string;
    };
    bank_account_details?: MinorCreditorBankAmendment;
  };
}

export type MinorCreditorBankAmendment =
  | { bank_account_type: 'None or not applicable'; uk_bank_details: null; non_uk_bank_details: null }
  | {
      bank_account_type: 'UK Bank';
      uk_bank_details: { account_name: string; sort_code: string; account_number: string; payment_reference: string };
      non_uk_bank_details: null;
    }
  | {
      bank_account_type: 'Non-UK Bank';
      uk_bank_details: null;
      non_uk_bank_details: {
        account_name: string;
        payment_reference: string;
        bic_or_swift_code: string | null;
        iban: string | null;
        bank_name: string | null;
        branch_code_or_sort_code: string | null;
        account_number: string | null;
      };
    };
