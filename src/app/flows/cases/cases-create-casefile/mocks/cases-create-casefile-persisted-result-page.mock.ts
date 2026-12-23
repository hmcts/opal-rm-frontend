import type { ICasesCreateCasefileOrderTermPage } from '../cases-create-casefile-order-terms-input/interfaces/cases-create-casefile-order-term-page.interface';

export const PERSISTED_CASEFILE_RESULT_PAGE: ICasesCreateCasefileOrderTermPage = {
  resultId: 'TEST01',
  title: 'Test order term',
  fields: [
    {
      name: 'amount',
      id: 'create_casefile_order_terms_input_amount',
      label: 'Amount',
      kind: 'money',
      required: true,
      hint: '',
      min: null,
      max: null,
      past: false,
      options: [],
      lookup: null,
    },
  ],
};
