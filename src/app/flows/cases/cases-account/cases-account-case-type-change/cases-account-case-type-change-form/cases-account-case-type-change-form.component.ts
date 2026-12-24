import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { AbstractFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base';
import { GovukErrorSummaryComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-error-summary';
import {
  GovukRadioComponent,
  GovukRadiosItemComponent,
} from '@hmcts/opal-frontend-common/components/govuk/govuk-radio';
import type { RespondentAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { caseTypeOptions, isCaseType } from '../utils/case-type-selection';
import type { CaseType } from '../types/case-type.type';
import { accountDisplayName } from '../../cases-account-respondent-details/utils/respondent-account-display';
import { CASES_ACCOUNT_CASE_TYPE_CHANGE_FORM_FIELD_ERRORS } from './constants/cases-account-case-type-change-form-field-errors.constant';

@Component({
  selector: 'app-cases-account-case-type-change-form',
  imports: [GovukErrorSummaryComponent, GovukRadioComponent, GovukRadiosItemComponent],
  templateUrl: './cases-account-case-type-change-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountCaseTypeChangeFormComponent extends AbstractFormBaseComponent {
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly displayName = accountDisplayName;
  protected readonly options = caseTypeOptions;
  protected override fieldErrors = CASES_ACCOUNT_CASE_TYPE_CHANGE_FORM_FIELD_ERRORS;
  public readonly header = input.required<RespondentAccountHeaderSummary>();
  public readonly returnPath = input.required<string>();
  public readonly pending = input(false);
  public readonly selection = output<CaseType>();
  public readonly cancelSelection = output<MouseEvent>();
  public override form = new FormGroup({
    caseType: new FormControl<CaseType | null>(null, (control) =>
      isCaseType(control.value) ? null : { required: true },
    ),
  });

  constructor() {
    super();
    this.setInitialErrorMessages();
    this.form.controls.caseType.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.formErrorSummaryMessage.length) this.handleErrorMessages();
    });
  }

  protected override hasUnsavedChanges(): boolean {
    return this.form.controls.caseType.value !== this.header().caseType;
  }

  public override ngOnInit(): void {
    this.form.controls.caseType.setValue(this.header().caseType, { emitEvent: false });
    super.ngOnInit();
  }

  public override handleFormSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.pending()) return;
    this.form.markAllAsTouched();
    this.handleErrorMessages();
    const choice = this.form.controls.caseType.value;
    if (!isCaseType(choice)) {
      afterNextRender(() => this.element.nativeElement.querySelector<HTMLElement>('.govuk-error-summary')?.focus(), {
        injector: this.injector,
      });
      return;
    }
    this.selection.emit(choice);
  }
}
