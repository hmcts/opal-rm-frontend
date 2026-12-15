import type { ICasesCreateCasefileBankDetailsFieldNames } from '../components/cases-create-casefile-bank-details/interfaces/cases-create-casefile-bank-details-field-names.interface';
import type { ICasesCreateCasefileApplicantBankFieldSource } from '../interfaces/cases-create-casefile-applicant-bank-field-source.interface';

export function mapCasesCreateCasefileApplicantBankFieldNames(
  fields: Readonly<ICasesCreateCasefileApplicantBankFieldSource>,
): ICasesCreateCasefileBankDetailsFieldNames {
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
