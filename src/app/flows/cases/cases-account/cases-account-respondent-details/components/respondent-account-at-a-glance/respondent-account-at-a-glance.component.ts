import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { APPLICANT_ACCOUNT_ROUTE } from '../../../routing/cases-account-details-root.constant';
import { RouterLink } from '@angular/router';
import { MojBadgeComponent } from '@hmcts/opal-frontend-common/components/moj/moj-badge';
import type { RespondentAccountAtAGlance } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { RESPONDENT_ACCOUNT_SUMMARY_TAB_CONTENT_STYLES } from '../../constants/respondent-account-summary-tab-content-styles.constant';
import {
  RESPONDENT_ACCOUNT_ROUTE,
  type RespondentAccountActionInfo,
} from '../../routing/cases-account-respondent-navigation';
import { type AccountDisplayRow, applicantRows, respondentRows } from '../../utils/respondent-account-display';

function rowContext(rows: AccountDisplayRow[]) {
  return { $implicit: rows.map(({ label, value, link }) => ({ label, link, lines: value?.split('\n') ?? null })) };
}

@Component({
  selector: 'app-respondent-account-at-a-glance',
  imports: [MojBadgeComponent, NgTemplateOutlet, RouterLink],
  templateUrl: './respondent-account-at-a-glance.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RespondentAccountAtAGlanceComponent {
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
  protected readonly commentInfo = computed<RespondentAccountActionInfo>(() => ({
    ...this.actionInfo(),
    comment: this.comment() === null ? 'add' : 'change',
  }));
  protected readonly commentLink = computed(() => [
    RESPONDENT_ACCOUNT_ROUTE,
    this.summary().respondentAccountId,
    'comment',
    'change',
  ]);

  public readonly summary = input.required<RespondentAccountAtAGlance>();
  public readonly canOpenApplicant = input(false);
  public readonly showActions = input.required<boolean>();
  public readonly actionInfo = input.required<RespondentAccountActionInfo>();
}
