import { ChangeDetectionStrategy, Component, input, output, viewChild, ElementRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { AbstractFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base';
import { GovukErrorSummaryComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-error-summary';
import { GovukTextAreaComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-text-area';
import type { AccountNoteHeader } from '../../interfaces/account-note-config.interface';
import { AccountDetailsFreshnessComponent } from '../account-details-freshness/account-details-freshness.component';

@Component({
  selector: 'app-cases-account-note-add-form',
  imports: [AccountDetailsFreshnessComponent, GovukErrorSummaryComponent, GovukTextAreaComponent],
  templateUrl: './cases-account-note-add-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountNoteAddFormComponent extends AbstractFormBaseComponent {
  private readonly freshness = viewChild<AccountDetailsFreshnessComponent, ElementRef<HTMLElement>>(
    AccountDetailsFreshnessComponent,
    { read: ElementRef },
  );
  protected readonly limit = 1000;
  protected override fieldErrors = {
    note: {
      required: { message: 'Add account note or click cancel to return', priority: 1 },
      maxlength: { message: 'Account note must be 1,000 characters or fewer', priority: 2 },
    },
  };
  readonly account = input.required<AccountNoteHeader>();
  readonly stale = input(false);
  readonly refreshing = input(false);
  readonly refresh = output<void>();
  readonly returnPath = input.required<string>();
  readonly pending = input(false);
  readonly cancelEdit = output<MouseEvent>();
  override form = new FormGroup({
    note: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(this.limit)],
    }),
  });

  constructor() {
    super();
    this.setInitialErrorMessages();
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.formErrorSummaryMessage.length) this.handleErrorMessages();
    });
  }

  protected override hasUnsavedChanges(): boolean {
    return this.form.controls.note.value !== '';
  }

  override handleFormSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.pending() || this.refreshing()) return;
    if (this.stale()) {
      this.freshness()!.nativeElement.querySelector<HTMLElement>('#account-note-freshness-warning')!.focus();
      return;
    }
    super.handleFormSubmit(event);
  }
}
