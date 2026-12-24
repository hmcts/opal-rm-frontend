import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { APPLICANT_ACCOUNT_ROUTE } from '../../routing/constants/cases-account-routing-paths.constant';
import { RouterLink } from '@angular/router';
import { MojBadgeComponent } from '@hmcts/opal-frontend-common/components/moj/moj-badge';
import type { RespondentAccountAtAGlance } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { RESPONDENT_ACCOUNT_SUMMARY_TAB_CONTENT_STYLES } from '../constants/respondent-account-summary-tab-content-styles.constant';
import { RESPONDENT_ACCOUNT_ROUTE, COMMENT_SEGMENT } from '../../routing/cases-account-respondent-navigation';
import { type AccountDisplayRow, applicantRows, respondentRows } from '../utils/respondent-account-display';

function rowContext(rows: AccountDisplayRow[]) {
  return { $implicit: rows.map(({ label, value, link }) => ({ label, link, lines: value?.split('\n') ?? null })) };
}

@Component({
  selector: 'app-cases-account-respondent-details-at-a-glance-tab',
  imports: [MojBadgeComponent, NgTemplateOutlet, RouterLink],
  templateUrl: './cases-account-respondent-details-at-a-glance-tab.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountRespondentDetailsAtAGlanceTabComponent {
  protected readonly style = RESPONDENT_ACCOUNT_SUMMARY_TAB_CONTENT_STYLES;
  protected readonly respondent = computed(() => rowContext(respondentRows(this.summary())));
  protected readonly applicant = computed(() => {
    const summary = this.summary();
    const link =
      this.canOpenApplicant() && summary.applicant
        ? [APPLICANT_ACCOUNT_ROUTE, summary.applicant.accountId, 'details']
        : undefined;
    return rowContext(applicantRows(summary, link));
  });
  protected readonly comment = computed(() => this.summary().comment?.trim() || null);
  protected readonly restrictedRespondent = computed(() => this.summary().respondent.restricted === true);
  protected readonly restrictedApplicant = computed(() => {
    const applicant = this.summary().applicant;
    return applicant?.kind === 'individual' && applicant.restricted === true;
  });
  protected readonly commentLink = computed(() => [
    RESPONDENT_ACCOUNT_ROUTE,
    this.summary().respondentAccountId,
    COMMENT_SEGMENT,
    'change',
    ...(this.changeAccess() === 'denied' ? ['permission-denied'] : []),
  ]);

  public readonly summary = input.required<RespondentAccountAtAGlance>();
  public readonly canOpenApplicant = input(false);
  public readonly changeAccess = input.required<'hidden' | 'allowed' | 'denied'>();
}
