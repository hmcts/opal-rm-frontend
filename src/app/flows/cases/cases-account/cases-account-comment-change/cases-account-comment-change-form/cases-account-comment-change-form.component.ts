import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { AbstractFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base';
import { GovukErrorSummaryComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-error-summary';
import { GovukTextAreaComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-text-area';
import type { RespondentAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { accountDisplayName } from '../../cases-account-respondent-details/utils/respondent-account-display';
import { CASES_ACCOUNT_COMMENT_CHANGE_FORM_FIELD_ERRORS } from './constants/cases-account-comment-change-form-field-errors.constant';

@Component({
  selector: 'app-cases-account-comment-change-form',
  imports: [GovukErrorSummaryComponent, GovukTextAreaComponent],
  templateUrl: './cases-account-comment-change-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountCommentChangeFormComponent extends AbstractFormBaseComponent {
  protected readonly displayName = accountDisplayName;
  protected readonly limit = 1000;
  protected override fieldErrors = CASES_ACCOUNT_COMMENT_CHANGE_FORM_FIELD_ERRORS;
  readonly header = input.required<RespondentAccountHeaderSummary>();
  readonly original = input.required<string>();
  readonly returnPath = input.required<string>();
  readonly pending = input(false);
  readonly cancelEdit = output<MouseEvent>();
  override form = new FormGroup({
    comment: new FormControl('', { nonNullable: true, validators: Validators.maxLength(this.limit) }),
  });

  constructor() {
    super();
    this.setInitialErrorMessages();
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.formErrorSummaryMessage.length) this.handleErrorMessages();
    });
  }

  protected override hasUnsavedChanges(): boolean {
    return this.form.controls.comment.value.trim() !== this.original();
  }

  override ngOnInit(): void {
    this.form.controls.comment.setValue(this.original(), { emitEvent: false });
    super.ngOnInit();
  }

  override handleFormSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (!this.pending()) super.handleFormSubmit(event);
  }
}
