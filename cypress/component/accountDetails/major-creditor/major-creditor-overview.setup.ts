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
import { RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG } from 'src/app/flows/cases/constants/release-1c-rm-account-details-feature-flag.constant';
import { OPAL_MAINTENANCE_RM_BUSINESS_UNIT_ID } from 'src/app/flows/services/opal-maintenance-service/constants/opal-maintenance-business-unit-ids.constant';

export const detailsPath = '/cases/account/major-creditor/11753/details';
export function setupMajorCreditorOverview(path = detailsPath, release: boolean | 'unresolved' = true) {
  const globalStore = new GlobalStore();
  const user = structuredClone(OPAL_USER_STATE_MOCK);
  user.status = 'active';
  user.business_unit_users = [
    {
      ...user.business_unit_users[0],
      business_unit_id: OPAL_MAINTENANCE_RM_BUSINESS_UNIT_ID,
      permissions: [
        { permission_id: PERMISSIONS['search-and-view-accounts'], permission_name: 'Search and view accounts' },
      ],
    },
  ];
  globalStore.setUserState(user);
  globalStore.setAuthenticated(true);
  globalStore.setFeatureFlags({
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
    .as('majorCreditorRouter');
}
