import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { AbstractNestedFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-nested-form-base';
import type { IAbstractFormControlErrorMessage } from '@hmcts/opal-frontend-common/components/abstract/interfaces';
import { GovukTextInputComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-text-input';
import { CapitalisationDirective } from '@hmcts/opal-frontend-common/directives/capitalisation';
import { TrimLeadingTrailingWhitespaceDirective } from '@hmcts/opal-frontend-common/directives/trim-leading-trailing-whitespace';
import type { ICasesAddressTextFieldNames } from './interfaces/cases-address-text-field-names.interface';

@Component({
  selector: 'app-cases-create-casefile-address-text-fields',
  imports: [GovukTextInputComponent, CapitalisationDirective, TrimLeadingTrailingWhitespaceDirective],
  templateUrl: './cases-address-text-fields.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAddressTextFieldsComponent extends AbstractNestedFormBaseComponent {
  @Input({ required: true }) public override form!: FormGroup;
  @Input({ required: true }) public override formControlErrorMessages!: IAbstractFormControlErrorMessage;
  @Input({ required: true }) public fieldNames!: ICasesAddressTextFieldNames;
  @Input() public capitalisePostalOrZipCode = false;
}
