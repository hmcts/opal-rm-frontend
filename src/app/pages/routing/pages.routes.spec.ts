import { APPLICANT_ACCOUNT_ROUTE } from '@app/flows/cases/cases-account/routing/cases-account-details-root.constant';
import {
  BUSINESS_UNIT_ID_RESOLVER,
  businessUnitRoutePermissionsGuard,
} from '@hmcts/opal-frontend-common/guards/business-unit-route-permissions';
import { dashboardLandingGuard } from '../dashboard/guards/dashboard-landing/dashboard-landing.guard';
import { dashboardSectionPermissionsGuard } from '../dashboard/guards/dashboard-section-permissions/dashboard-section-permissions.guard';
import { dashboardTypeGuard } from '../dashboard/guards/dashboard-type/dashboard-type.guard';
import { CasesDraftNavigationService } from '@app/flows/cases/cases-draft/services/cases-draft-navigation.service';
import { casesDraftAccessGuard } from '@app/flows/cases/cases-draft/routing/guards/cases-draft-access.guard';
import { canDeactivateGuard } from '@hmcts/opal-frontend-common/guards/can-deactivate';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { CASES_CREATE_CASEFILE_ROUTING_PATHS } from '@app/flows/cases/cases-create-casefile/routing/constants/cases-create-casefile-routing-paths.constant';
import { describe, expect, it } from 'vitest';
import { routing } from './pages.routes';
import { CasesDraftCasefileStore } from '@app/flows/cases/cases-draft/stores/cases-draft-casefile.store';
import { release1cRmCreateCaseFilesFeatureFlagGuard } from '@app/flows/cases/utils/resolve-create-case-files-release.utils';

describe('page routes', () => {
  it('keeps the landing guard separate and preserves dashboard guard order', () => {
    expect(routing.find(({ path }) => path === 'dashboard')?.canActivate).toEqual([dashboardLandingGuard]);
    expect(routing.find(({ path }) => path === 'dashboard/:dashboardType')?.canActivate).toEqual([
      dashboardTypeGuard,
      dashboardSectionPermissionsGuard,
    ]);
  });

  it('shares checker navigation above separately guarded dashboard and persisted groups', () => {
    const route = routing.find((candidate) => candidate.path === 'cases/draft/check-and-validate');
    expect(route?.providers).toContain(CasesDraftNavigationService);
    expect(route?.canActivate).toEqual([release1cRmCreateCaseFilesFeatureFlagGuard]);
    const dashboard = route?.children?.find((child) => child.data?.['routePermissionId'] === 22);
    const persisted = route?.children?.find((child) => Array.isArray(child.data?.['routePermissionId']));
    expect(dashboard?.canActivateChild).toContain(businessUnitRoutePermissionsGuard);
    expect(persisted?.data?.['routePermissionId']).toEqual([21, 22]);
    expect(persisted?.canActivateChild).toContain(businessUnitRoutePermissionsGuard);
    expect(persisted?.providers).toContainEqual({
      provide: BUSINESS_UNIT_ID_RESOLVER,
      useFactory: expect.any(Function),
    });
  });
  it('keeps primary navigation on Applicant Details and hides it for account actions', () => {
    const route = routing.find((candidate) => candidate.path === 'cases/account');
    expect(route?.data).toEqual({ sectionKey: 'cases' });
    const respondent = route?.children?.find(({ path }) => path === 'respondent/:respondentAccountId');
    const applicant = route?.children?.find(({ path }) => path === 'applicant/:applicantAccountId');
    const minorCreditor = route?.children?.find(({ path }) => path === 'minor-creditor/:creditorAccountId');
    const majorCreditor = route?.children?.find(({ path }) => path === 'major-creditor/:creditorAccountId');
    expect(majorCreditor?.children?.map(({ path }) => path)).toEqual(['details']);
    expect(minorCreditor?.children?.map(({ path }) => path)).toEqual(['details', 'creditor/change', 'note/add']);
    expect(minorCreditor?.children?.find(({ path }) => path === 'details')?.data?.['hidePrimaryNav']).toBeUndefined();
    expect(minorCreditor?.children?.find(({ path }) => path === 'note/add')?.data).toMatchObject(
      PRIMARY_NAV_HIDDEN_ROUTE_DATA,
    );
    expect(applicant?.data?.['hidePrimaryNav']).toBeUndefined();
    expect(applicant?.children?.map(({ path }) => path)).toEqual(['details', 'applicant/change', 'note/add']);
    const change = applicant?.children?.find(({ path }) => path === 'applicant/change');
    expect(change?.data).toEqual({
      ...PRIMARY_NAV_HIDDEN_ROUTE_DATA,
      accountRoute: APPLICANT_ACCOUNT_ROUTE,
      idParam: 'applicantAccountId',
      returnTab: 'applicant',
      returnLinkId: 'applicant-account-change-return',
    });
    expect(change?.children?.map(({ path }) => path)).toEqual(['', 'permission-denied']);
    expect(change?.children?.every((child) => child.data?.['hidePrimaryNav'] === undefined)).toBe(true);
    expect(applicant?.children?.find(({ path }) => path === 'details')?.data?.['hidePrimaryNav']).toBeUndefined();
    expect(applicant?.children?.find(({ path }) => path === 'note/add')?.data).toMatchObject(
      PRIMARY_NAV_HIDDEN_ROUTE_DATA,
    );
    expect(respondent?.data).toEqual(PRIMARY_NAV_HIDDEN_ROUTE_DATA);
    expect(respondent?.children?.map(({ path }) => path)).toEqual([
      'details',
      'respondent/change',
      'respondent/change/permission-denied',
      'authority/change',
      'authority/change/permission-denied',
      'note/add',
      'case-type/change',
      'comment/change',
    ]);
  });

  it('registers the Create Casefile shell', () => {
    const route = routing.find(
      (candidate) => candidate.path === CASES_CREATE_CASEFILE_ROUTING_PATHS.root && candidate.canDeactivate,
    );

    expect(route?.canActivate).toEqual([release1cRmCreateCaseFilesFeatureFlagGuard, casesDraftAccessGuard]);
    expect(route?.canActivateChild).toEqual([release1cRmCreateCaseFilesFeatureFlagGuard, casesDraftAccessGuard]);
    expect(route?.canDeactivate).toEqual([canDeactivateGuard]);
    expect(route?.data).toEqual({ ...PRIMARY_NAV_HIDDEN_ROUTE_DATA, sectionKey: 'cases' });
    expect(route?.loadComponent).toEqual(expect.any(Function));
    expect(route?.children).toBeDefined();
  });
});

describe('persisted route boundary', () => {
  it('uses a read-authorised shell for persisted details while retaining the inputter amendment boundary', () => {
    const groups = routing.filter((route) => route.path === CASES_CREATE_CASEFILE_ROUTING_PATHS.root);
    expect(groups).toHaveLength(2);
    expect(groups.every((route) => route.providers?.includes(CasesDraftCasefileStore))).toBe(true);
    expect(groups[0].loadComponent).toEqual(expect.any(Function));
    expect(groups[0].canActivate).toEqual([
      release1cRmCreateCaseFilesFeatureFlagGuard,
      businessUnitRoutePermissionsGuard,
    ]);
    expect(groups[0].data?.['routePermissionId']).toEqual([21, 22]);
    expect(groups[0].children?.[0].data?.['casefileIntent']).toBe('inputter-view');
    expect(groups[0].children?.[0].resolve?.['draftCasefile']).toEqual(expect.any(Function));
    const amendment = groups[1].children?.find((route) => route.path === 'task-list/:draftCasefileId');
    expect(amendment?.data?.['casefileIntent']).toBe('inputter-amend');
    expect(amendment?.resolve?.['draftCasefile']).toEqual(expect.any(Function));
    expect(groups[1].canActivateChild).toContain(casesDraftAccessGuard);
  });
  it('registers a visible containerless lazy dashboard with the access boundary on child navigation', () => {
    const route = routing.find((route) => route.path === 'cases/draft/create-and-manage');
    expect(route?.canActivate).toEqual([release1cRmCreateCaseFilesFeatureFlagGuard, casesDraftAccessGuard]);
    expect(route?.loadChildren).toEqual(expect.any(Function));
    expect(route?.loadComponent).toBeUndefined();
    expect(route?.data?.['hidePrimaryNav']).not.toBe(true);
    expect(route?.canActivateChild).toEqual([release1cRmCreateCaseFilesFeatureFlagGuard, casesDraftAccessGuard]);
  });
});
