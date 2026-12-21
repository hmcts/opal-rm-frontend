import type { ICasesBankDetailsFieldNames } from '../components/cases-bank-details/interfaces/cases-bank-details-field-names.interface';
import type { ICasesApplicantBankFieldSource } from '../interfaces/cases-applicant-bank-field-source.interface';

export function mapCasesApplicantBankFieldNames(
  fields: Readonly<ICasesApplicantBankFieldSource>,
): ICasesBankDetailsFieldNames {
  return {
    bankType: fields.bankType,
    ukNameOnAccount: fields.ukBankNameOnAccount,
    ukSortCode: fields.ukBankSortCode,
    ukAccountNumber: fields.ukBankAccountNumber,
    ukPaymentReference: fields.ukBankPaymentReference,
    nonUkNameOnAccount: fields.nonUkBankNameOnAccount,
    nonUkAccountNumber: fields.nonUkBankAccountNumber,
    nonUkPaymentReference: fields.nonUkBankPaymentReference,
    nonUkBicSwiftCode: fields.nonUkBankBicSwiftCode,
    nonUkIban: fields.nonUkBankIban,
    nonUkBankName: fields.nonUkBankName,
    nonUkBranchSortCode: fields.nonUkBankBranchSortCode,
  };
}
