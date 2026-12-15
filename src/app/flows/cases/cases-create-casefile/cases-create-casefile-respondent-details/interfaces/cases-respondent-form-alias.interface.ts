import type { ICasesCreateCasefilePartyAlias } from '../../interfaces/cases-create-casefile-party-alias.interface';

export interface ICasesRespondentFormAlias extends ICasesCreateCasefilePartyAlias {
  aliasId?: number;
  sequence?: number;
}
