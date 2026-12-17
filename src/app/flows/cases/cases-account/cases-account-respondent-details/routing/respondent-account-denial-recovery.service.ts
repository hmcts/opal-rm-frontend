import { inject, Injectable } from '@angular/core';
import { PRIMARY_OUTLET, Router, type UrlTree } from '@angular/router';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { CASES_DRAFT_CHECKER_ROUTING_PATHS } from '../../../cases-draft/routing/constants/cases-draft-checker-routing-paths.constant';
import { CASES_DRAFT_ROUTING_PATHS } from '../../../cases-draft/routing/constants/cases-draft-routing-paths.constant';

const approvedDashboardUrls = [CASES_DRAFT_ROUTING_PATHS, CASES_DRAFT_CHECKER_ROUTING_PATHS].map(
  ({ root, children }) => `/${root}/${children.tabs}#approved`,
);

export interface ApprovedOrigin {
  url: UrlTree;
  accountPath: string;
  navigationId: number;
}

function primaryPath(url: UrlTree): string {
  return url.root.children[PRIMARY_OUTLET]?.segments.map(({ path }) => path).join('/') ?? '';
}

@Injectable({ providedIn: 'root' })
export class RespondentAccountDenialRecoveryService {
  private readonly router = inject(Router);
  private denial: { navigationId: number; url: UrlTree } | null = null;

  public captureApprovedOrigin(): ApprovedOrigin | null {
    const navigation = this.router.currentNavigation();
    const previous = navigation?.previousNavigation;
    const previousUrl = previous?.finalUrl;
    const source = previousUrl && this.router.serializeUrl(previousUrl);
    const approvedUrl = approvedDashboardUrls.find((url) => url === source);
    return navigation?.finalUrl && previous && approvedUrl
      ? {
          url: this.router.parseUrl(approvedUrl),
          accountPath: primaryPath(navigation.finalUrl),
          navigationId: previous.id,
        }
      : null;
  }

  public recordReadDenial(origin: ApprovedOrigin | null, readPhase: 'entry' | 'details'): void {
    const navigation = this.router.currentNavigation();
    const previous = navigation?.previousNavigation;
    const from = previous?.finalUrl;
    // The common interceptor schedules the denial before forwarding the HTTP error to the read.
    if (!origin || !navigation || !previous || !from) return;
    if (this.router.serializeUrl(navigation.extractedUrl) !== `/${PAGES_ROUTING_PATHS.children.permissionDenied}`)
      return;

    const fromApproved = previous.id === origin.navigationId;
    const fromDetails = primaryPath(from) === origin.accountPath;
    if (readPhase === 'entry' ? fromApproved : fromDetails) {
      this.denial = { navigationId: navigation.id, url: origin.url };
    }
  }

  public returnUrl(): UrlTree | null {
    return this.denial && this.denial.navigationId === this.router.currentNavigation()?.id ? this.denial.url : null;
  }
}
