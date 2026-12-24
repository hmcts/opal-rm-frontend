import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { LaunchDarklyService } from '@hmcts/opal-frontend-common/services/launch-darkly-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { SessionService } from '@hmcts/opal-frontend-common/services/session-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { mount } from 'cypress/angular';
import { NEVER, of } from 'rxjs';
import { AppComponent } from 'src/app/app.component';
import { appConfig } from 'src/app/app.config';
import { PERMISSIONS } from 'src/app/constants/permissions.constant';
import { RELEASE_1C_RM_CREATE_CASE_FILES_FEATURE_FLAG } from 'src/app/flows/cases/constants/release-1c-rm-create-case-files-feature-flag.constant';
import { RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG } from 'src/app/flows/cases/constants/release-1c-rm-account-details-feature-flag.constant';
import { CASES_DRAFT_ROUTING_PATHS } from 'src/app/flows/cases/cases-draft/routing/constants/cases-draft-routing-paths.constant';
import { OPAL_MAINTENANCE_RM_BUSINESS_UNIT_ID } from 'src/app/flows/services/opal-maintenance-service/constants/opal-maintenance-business-unit-ids.constant';
import { createCasesDraftSummary } from 'src/app/flows/cases/cases-draft/mocks/cases-draft-summary.mock';

export const approvedPath = `/${CASES_DRAFT_ROUTING_PATHS.root}/${CASES_DRAFT_ROUTING_PATHS.children.tabs}#approved`;
export const detailsPath = '/cases/account/minor-creditor/11751/details';
export const publishedMinorCreditors = createCasesDraftSummary({
  casefile_status: 'PUBLISHED',
  casefile_snapshot: {
    respondent_account: { account_id: 11748, account_number: 'RM0011748' },
    minor_creditor_accounts: [
      { creditor_sequence: 1, account_id: 11751, account_number: 'MC0011751' },
      { creditor_sequence: 2, account_id: 11752, account_number: 'MC0011752' },
      { creditor_sequence: 3, account_number: 'MC0011753' },
    ],
  },
});

export function setupMinorCreditorOverview(
  path = detailsPath,
  release: boolean | 'unresolved' = true,
  maintenanceUnit: number | null = 44,
  canSearch = true,
  bankUnit?: number,
  noteUnit?: number | null,
) {
  const globalStore = new GlobalStore();
  const user = structuredClone(OPAL_USER_STATE_MOCK);
  user.status = 'active';
  user.business_unit_users = [
    {
      ...user.business_unit_users[0],
      business_unit_id: OPAL_MAINTENANCE_RM_BUSINESS_UNIT_ID,
      business_unit_user_id: publishedMinorCreditors.submitted_by,
      permissions: [
        ...(canSearch
          ? [{ permission_id: PERMISSIONS['search-and-view-accounts'], permission_name: 'Search and view accounts' }]
          : []),
        {
          permission_id: PERMISSIONS['create-and-manage-draft-casefiles'],
          permission_name: 'Create and Manage Draft Casefiles',
        },
      ],
    },
  ];
  if (maintenanceUnit !== null) {
    user.business_unit_users.push({
      ...user.business_unit_users[0],
      business_unit_id: maintenanceUnit,
      permissions: [{ permission_id: PERMISSIONS['account-maintenance'], permission_name: 'Account Maintenance' }],
    });
  }
  if (bankUnit !== undefined) {
    const grant = {
      permission_id: PERMISSIONS['view-creditor-bank-details'],
      permission_name: 'View Creditor Bank Details',
    };
    const role = user.business_unit_users.find((unit) => unit.business_unit_id === bankUnit);
    if (role) role.permissions.push(grant);
    else
      user.business_unit_users.push({
        ...user.business_unit_users[0],
        business_unit_id: bankUnit,
        permissions: [grant],
      });
  }
  if (noteUnit != null)
    user.business_unit_users.push({
      ...user.business_unit_users[0],
      business_unit_id: noteUnit,
      permissions: [{ permission_id: PERMISSIONS['rm-add-account-notes'], permission_name: 'RM Add Account Notes' }],
    });
  globalStore.setUserState(user);
  globalStore.setAuthenticated(true);
  globalStore.setFeatureFlags({
    [RELEASE_1C_RM_CREATE_CASE_FILES_FEATURE_FLAG]: true,
    ...(release === 'unresolved' ? {} : { [RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG]: release }),
  });

  return cy
    .document()
    .then((document) => {
      document.documentElement.lang = 'en';
      document.body.classList.add('govuk-template__body');

      return mount(AppComponent, {
        providers: [
          appConfig.providers[0], // Production route table and router options.
          appConfig.providers[2], // Production browser HTTP and interceptors.
          { provide: GlobalStore, useValue: globalStore },
          { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
          { provide: OpalUserService, useValue: { getLoggedInUserState: () => of(user) } },
          { provide: SessionService, useValue: { getTokenExpiry: () => NEVER } },
          { provide: AppInsightsService, useValue: { logException: () => undefined, logPageView: () => undefined } },
          {
            provide: LaunchDarklyService,
            useValue: {
              initializeLaunchDarklyFlags: () => Promise.resolve(),
              initializeLaunchDarklyClient: () => undefined,
              initializeLaunchDarklyChangeListener: () => undefined,
            },
          },
        ],
      });
    })
    .then(({ fixture }) => {
      const router = TestBed.inject(Router);
      return router.navigateByUrl(path).then(() => {
        fixture.detectChanges();
        return router;
      });
    })
    .as('minorCreditorRouter');
}
