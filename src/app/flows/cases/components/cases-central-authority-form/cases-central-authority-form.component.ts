import { casesAccountFormSnapshot } from '../../utils/cases-account-form-snapshot';
import { AutocompleteActionsDirective } from '../../directives/autocomplete-actions.directive';
import { captureAutocompleteSelection, isAutocompleteSelection } from '../../utils/autocomplete-selection';
import {
  afterNextRender,
  DestroyRef,
  ElementRef,
  inject,
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AbstractFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base';
import { AlphagovAccessibleAutocompleteComponent } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete';
import type { IAlphagovAccessibleAutocompleteItem } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete/interfaces';
import { GovukCancelLinkComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-cancel-link';
import { GovukErrorSummaryComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-error-summary';
import { GovukTextInputComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-text-input';
import { CapitalisationDirective } from '@hmcts/opal-frontend-common/directives/capitalisation';
import { CASES_CENTRAL_AUTHORITY_FIELD_ERRORS } from './constants/cases-central-authority-field-errors.constant';
import { CASES_CENTRAL_AUTHORITY_FIELD_NAMES } from './constants/cases-central-authority-field-names.constant';
import type { ICasesCentralAuthorityFieldErrors } from './interfaces/cases-central-authority-field-errors.interface';
import type {
  AuthorityEditData,
  ICasesCentralAuthorityFormData,
} from './interfaces/cases-central-authority-form-data.interface';
import type { ICasesCentralAuthorityForm } from './interfaces/cases-central-authority-form.interface';

interface ICasesCentralAuthorityFormControls {
  create_casefile_central_authority_remo_reference: FormControl<string | null>;
  create_casefile_central_authority_reference: FormControl<string | null>;
  create_casefile_central_authority_major_creditor_id: FormControl<number | null>;
}

@Component({
  selector: 'app-cases-create-casefile-central-authority-form',
  imports: [
    ReactiveFormsModule,
    AlphagovAccessibleAutocompleteComponent,
    AutocompleteActionsDirective,
    GovukCancelLinkComponent,
    GovukErrorSummaryComponent,
    GovukTextInputComponent,
    CapitalisationDirective,
  ],
  templateUrl: './cases-central-authority-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesCentralAuthorityFormComponent extends AbstractFormBaseComponent implements OnInit {
  private entrySnapshot = '';
  private editedInput?: HTMLInputElement;
  private typedName = '';
  private selection: 'initial' | 'typing' | 'cleared' | 'confirmed' = 'initial';

  @Output() protected override formSubmit = new EventEmitter<ICasesCentralAuthorityForm>();
  protected override fieldErrors: ICasesCentralAuthorityFieldErrors = CASES_CENTRAL_AUTHORITY_FIELD_ERRORS;

  // eslint-disable-next-line @angular-eslint/no-output-native
  @Output() public readonly cancel = new EventEmitter<void>();

  @Input() public accountMode = false;
  @Input() public pending = false;
  @Input() public returnPath = '';
  @Output() public readonly accountSubmit = new EventEmitter<{ formData: AuthorityEditData }>();
  @Input({ required: true }) public initialFormData!: ICasesCentralAuthorityFormData;
  @Input({ required: true }) public centralAuthorityAutocompleteItems!: (IAlphagovAccessibleAutocompleteItem & {
    active?: boolean;
  })[];
  public readonly fieldNames = CASES_CENTRAL_AUTHORITY_FIELD_NAMES;
  public override form = new FormGroup<ICasesCentralAuthorityFormControls>({
    create_casefile_central_authority_remo_reference: new FormControl<string | null>(null, Validators.maxLength(20)),
    create_casefile_central_authority_reference: new FormControl<string | null>(null, Validators.maxLength(50)),
    create_casefile_central_authority_major_creditor_id: new FormControl<number | null>(null),
  });

  public constructor() {
    super();
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    const authorityInput = () =>
      host.querySelector<HTMLInputElement>(`#${this.fieldNames.majorCreditorId}-autocomplete`);
    afterNextRender(() => {
      if (!this.accountMode) return;
      // Common UI recreates the input on a confirmed ID to null transition.
      const observer = new MutationObserver(() => {
        if (this.selection !== 'typing') return;
        const input = authorityInput();
        if (input && input !== this.editedInput && !input.value) {
          this.editedInput = input;
          input.value = this.typedName;
          // Restore the chooser query on focus without opening suggestions while the field is blurred.
          input.addEventListener('focus', () => input.dispatchEvent(new Event('input')), { capture: true, once: true });
        }
      });
      observer.observe(host, { childList: true, subtree: true });
      destroyRef.onDestroy(() => observer.disconnect());
    });
    captureAutocompleteSelection((event) => {
      if (!this.accountMode) return;
      if (event instanceof KeyboardEvent && event.key === 'Escape') {
        if (!(event.target instanceof HTMLElement) || event.target.getAttribute('role') !== 'option') return;
        const input = authorityInput();
        if (!input) return;
        // The chooser confirms its highlight on Escape. Restore the query first without emitting a user edit.
        input.focus();
        input.dispatchEvent(new Event('input'));
      } else if (isAutocompleteSelection(event, this.fieldNames.majorCreditorId)) {
        this.selection = 'confirmed';
      }
    });
  }

  protected override hasUnsavedChanges(): boolean {
    if (this.accountMode) {
      const values = this.form.getRawValue();
      const unresolved =
        values[this.fieldNames.majorCreditorId] === null &&
        (this.selection === 'typing' || this.selection === 'confirmed');
      return unresolved || casesAccountFormSnapshot(values) !== this.entrySnapshot;
    }

    const authorityChanged =
      this.form.controls[CASES_CENTRAL_AUTHORITY_FIELD_NAMES.majorCreditorId].value !==
      this.initialFormData[CASES_CENTRAL_AUTHORITY_FIELD_NAMES.majorCreditorId];

    return (
      super.hasUnsavedChanges() ||
      (!this.formSubmitted && authorityChanged) ||
      this.selection === 'typing' ||
      this.selection === 'cleared'
    );
  }

  public handleAuthorityInput(event: Event): void {
    if (!this.accountMode || !(event.target instanceof HTMLInputElement)) return;
    // Common UI can emit null for a typo and for a deletion, and mark either pristine on blur.
    this.editedInput = event.target;
    this.typedName = event.target.value;
    this.selection = this.typedName === '' ? 'cleared' : 'typing';
    const control = this.form.controls[this.fieldNames.majorCreditorId];
    control.markAsDirty();
    control.setValue(null, { emitEvent: false });
    this.unsavedChanges.emit(this.hasUnsavedChanges());
  }

  public cancelAccount(event: Event): void {
    event.preventDefault();
    this.cancel.emit();
  }

  public override handleFormSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.pending) return;
    if (!this.accountMode || !this.form.valid) {
      super.handleFormSubmit(event);
      return;
    }
    this.handleErrorMessages();
    this.accountSubmit.emit({
      formData: { ...this.form.getRawValue(), authorityCleared: this.selection === 'cleared' },
    });
  }

  public override ngOnInit(): void {
    this.form.controls.create_casefile_central_authority_major_creditor_id.addValidators((control) =>
      control.value === null ||
      this.centralAuthorityAutocompleteItems.some((item) => item.value === control.value && item.active !== false)
        ? null
        : { invalidSelection: true },
    );
    if (this.accountMode) {
      this.form.controls[this.fieldNames.majorCreditorId].addValidators((control) => {
        const lostSelection =
          control.value === null &&
          (this.selection === 'typing' ||
            this.selection === 'confirmed' ||
            (this.selection === 'initial' && this.initialFormData[this.fieldNames.majorCreditorId] !== null));
        return lostSelection ? { invalidSelection: true } : null;
      });
    }
    this.setInitialErrorMessages();
    this.rePopulateForm(this.initialFormData);
    if (this.accountMode) this.entrySnapshot = casesAccountFormSnapshot(this.form.getRawValue());
    super.ngOnInit();
  }
}
