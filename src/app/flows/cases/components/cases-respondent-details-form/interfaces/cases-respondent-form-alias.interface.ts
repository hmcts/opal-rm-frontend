import type { ICasesPartyAlias } from '../../../interfaces/cases-party-alias.interface';

export interface ICasesRespondentFormAlias extends ICasesPartyAlias {
  aliasId?: number;
  sequence?: number;
}
