import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CasesMinorCreditorDetailsFormComponent } from '../../../../components/cases-minor-creditor-details-form/cases-minor-creditor-details-form.component';
import type { ICasesMinorCreditorFormData } from '../../../../components/cases-minor-creditor-details-form/interfaces/cases-minor-creditor-form-data.interface';
import { AccountEditorBaseComponent } from '../../../components/abstract/account-editor-base/account-editor-base.component';
import { AccountEditorShellComponent } from '../../../components/account-editor-shell/account-editor-shell.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../../../constants/account-details-banner-messages.constant';
import {
  MINOR_CREDITOR_ACCOUNT_ROUTE,
  MINOR_CREDITOR_ACCOUNT_TAB,
} from '../../../routing/cases-account-details-root.constant';
import { MinorCreditorAccountChangeStore } from '../../stores/minor-creditor-account-change.store';
import type { MinorCreditorAccountChangeEntry } from '../../types/minor-creditor-account-change-entry.type';

@Component({
  selector: 'app-cases-account-minor-creditor-change',
  imports: [CasesMinorCreditorDetailsFormComponent, AccountEditorShellComponent],
  templateUrl: './cases-account-minor-creditor-change.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class CasesAccountMinorCreditorChangeComponent extends AccountEditorBaseComponent<
  MinorCreditorAccountChangeEntry,
  ICasesMinorCreditorFormData
> {
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.minorCreditorUpdated;
  constructor() {
    super(inject(MinorCreditorAccountChangeStore), {
      dataKey: 'minorCreditorChange',
      accountRoute: MINOR_CREDITOR_ACCOUNT_ROUTE,
      returnTab: MINOR_CREDITOR_ACCOUNT_TAB,
      navigationInfo: { returnTab: MINOR_CREDITOR_ACCOUNT_TAB },
      alertId: 'minor-creditor-change-error',
      sectionTarget: () => 'h1',
    });
  }
}
