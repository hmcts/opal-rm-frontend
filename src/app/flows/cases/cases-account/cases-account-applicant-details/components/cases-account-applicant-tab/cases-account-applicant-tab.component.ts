import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { of } from 'rxjs';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import type { ApplicantAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { AccountDetailsSummaryCardComponent } from '../../../components/account-details-summary-card/account-details-summary-card.component';
import { AccountDetailsReadErrorComponent } from '../../../components/account-details-read-error/account-details-read-error.component';
import { APPLICANT_ACCOUNT_ROUTE } from '../../../routing/cases-account-details-root.constant';
import { ApplicantAccountDetailsStore } from '../../stores/applicant-account-details.store';
import { ApplicantAccountTabStore } from '../../stores/applicant-account-tab.store';
import { applicantAccountCards } from '../../utils/applicant-account-cards';
import { APPLICANT_ACCOUNT_TAB_CONTENT_STYLES } from '../../constants/applicant-account-tab-content-styles.constant';

@Component({
  selector: 'app-cases-account-applicant-tab',
  imports: [
    AccountDetailsSummaryCardComponent,
    AccountDetailsReadErrorComponent,
    MojAlertComponent,
    MojAlertContentComponent,
    MojAlertIconComponent,
    MojAlertTextComponent,
  ],
  providers: [ApplicantAccountTabStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cases-account-applicant-tab.component.html',
})
export class CasesAccountApplicantTabComponent {
  private readonly parent = inject(ApplicantAccountDetailsStore);
  protected readonly state = inject(ApplicantAccountTabStore);
  protected readonly style = APPLICANT_ACCOUNT_TAB_CONTENT_STYLES;
  protected readonly view = computed(() => {
    const account = this.state.data()?.body;
    return account ? { account, cards: applicantAccountCards(account) } : null;
  });
  protected readonly changeRoute = computed(() => [
    APPLICANT_ACCOUNT_ROUTE,
    this.header().applicantAccountId,
    'applicant',
    'change',
    ...(this.changeAccess() === 'denied' ? ['permission-denied'] : []),
  ]);

  readonly header = input.required<ApplicantAccountHeaderSummary>();
  readonly changeAccess = input.required<'hidden' | 'allowed' | 'denied'>();

  constructor() {
    const unregister = this.parent.registerTab({
      loading: this.state.loading,
      canRefresh: () => of(true),
      reload: (id) => this.state.reload(id),
      accept: (header) => this.state.accept(header),
      cancel: () => this.state.cancel(),
      resume: () => this.state.resume(),
    });
    inject(DestroyRef).onDestroy(unregister);
    effect(() => {
      const header = this.header();
      untracked(() => this.state.open(header));
    });
  }
}
