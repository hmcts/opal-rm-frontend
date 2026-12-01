import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';

@Component({
  selector: 'app-account-details-loading',
  imports: [CustomDeferredLiveRegionAnnouncement],
  template: `
    <opal-lib-custom-deferred-live-region-announcement
      [id]="idPrefix() + '-loading'"
      [message]="loading() ? 'Loading account details' : ''"
    />
    @if (loading()) {
      <p class="govuk-body" aria-hidden="true">Loading account details</p>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetailsLoadingComponent {
  readonly idPrefix = input.required<string>();
  readonly loading = input.required<boolean>();
}
