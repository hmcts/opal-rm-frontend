import { ChangeDetectionStrategy, Component, Input, input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { AbstractNestedFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-nested-form-base';
import type { IAbstractFormControlErrorMessage } from '@hmcts/opal-frontend-common/components/abstract/interfaces';
import { AlphagovAccessibleAutocompleteComponent } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete';
import type { IAlphagovAccessibleAutocompleteItem } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete/interfaces';
import { CasesAddressTextFieldsComponent } from '../cases-address-text-fields/cases-address-text-fields.component';
import type { ICasesAddressFieldNames } from './interfaces/cases-address-field-names.interface';

@Component({
  selector: 'app-cases-create-casefile-address',
  imports: [AlphagovAccessibleAutocompleteComponent, CasesAddressTextFieldsComponent],
  templateUrl: './cases-address.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAddressComponent extends AbstractNestedFormBaseComponent {
  public readonly countryHint = input('');
  @Input({ required: true }) public override form!: FormGroup;
  @Input({ required: true }) public override formControlErrorMessages!: IAbstractFormControlErrorMessage;
  @Input({ required: true }) public fieldNames!: ICasesAddressFieldNames;
  @Input({ required: true }) public countryAutocompleteItems!: IAlphagovAccessibleAutocompleteItem[];
  @Input() public capitalisePostalOrZipCode = false;
}
