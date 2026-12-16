import type { FormArray, FormGroup } from '@angular/forms';
import type { ICasesAccountFormAlias } from '../interfaces/cases-account-form-alias.interface';
import type { ICasesPartyAlias } from '../interfaces/cases-party-alias.interface';
export class CasesFormAliasIdentities {
  private readonly identities = new WeakMap<FormGroup, ICasesAccountFormAlias>();
  remember(groups: FormArray<FormGroup>, aliases: ICasesAccountFormAlias[]): void {
    groups.controls.forEach((group, index) => this.identities.set(group, aliases[index]));
  }
  apply(aliases: ICasesPartyAlias[], groups: FormArray<FormGroup>): ICasesAccountFormAlias[] {
    return aliases.map((alias, index) => {
      const original = this.identities.get(groups.at(index));
      return original?.aliasId === undefined
        ? alias
        : { ...alias, aliasId: original.aliasId, sequence: original.sequence };
    });
  }
}
