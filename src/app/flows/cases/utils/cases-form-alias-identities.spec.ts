import { FormArray, FormGroup } from '@angular/forms';
import { CasesFormAliasIdentities } from './cases-form-alias-identities';
describe('Cases form alias identity', () => {
  it('retains metadata for a surviving group and never lends a removed ID to a new row', () => {
    const identities = new CasesFormAliasIdentities();
    const groups = new FormArray([new FormGroup({}), new FormGroup({})]);
    identities.remember(groups, [
      { firstNames: 'First', lastName: 'Alias', aliasId: 1, sequence: 1 },
      { firstNames: 'Second', lastName: 'Alias', aliasId: 2, sequence: 4 },
    ]);
    groups.removeAt(0);
    groups.push(new FormGroup({}));
    expect(
      identities.apply(
        [
          { firstNames: 'Edited', lastName: 'Alias' },
          { firstNames: 'New', lastName: 'Alias' },
        ],
        groups,
      ),
    ).toEqual([
      { firstNames: 'Edited', lastName: 'Alias', aliasId: 2, sequence: 4 },
      { firstNames: 'New', lastName: 'Alias' },
    ]);
  });
});
