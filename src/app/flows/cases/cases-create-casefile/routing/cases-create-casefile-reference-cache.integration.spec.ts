import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { EMPTY, Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createPersistedCasefileDetail,
  PERSISTED_CASEFILE_REFERENCES,
  PERSISTED_CASEFILE_RESULT_DETAIL,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-draft-casefile-detail.mock';
import { OPAL_MAINTENANCE_RESULT_DETAILS_MOCK } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-result-details.mock';
import { CURRENT_AUTHORITIES_MOCK } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-current-authorities.mock';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { casesDraftCasefileResolver } from '../../cases-draft/routing/resolvers/cases-draft-casefile.resolver';
import { CasesCreateCasefileOrderTermLookupsService } from '../cases-create-casefile-order-terms-input/services/cases-create-casefile-order-term-lookups.service';
import { CasesCreateCasefileOrderTermsLoadService } from '../cases-create-casefile-order-terms-select/services/cases-create-casefile-order-terms-load.service';
import { CasesCreateCasefileStore } from '../stores/cases-create-casefile.store';
import { fetchCasesCreateCasefileOrderTermResolver } from './resolvers/fetch-cases-create-casefile-order-term-resolver/fetch-cases-create-casefile-order-term.resolver';

const base = '/opal-maintenance-service/';
const detailUrl = base + 'results/TEST01';
const resultsUrl = base + 'results?order_term=true&active=true';
const valid = PERSISTED_CASEFILE_RESULT_DETAIL;

describe('Casefile reference lookups with the shared Maintenance client', () => {
  let http: HttpTestingController;
  let service: OpalMaintenanceService;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([httpErrorInterceptor, httpRetryInterceptor])),
        provideHttpClientTesting(),
        CasesCreateCasefileOrderTermLookupsService,
        CasesCreateCasefileStore,
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
      ],
    });
    const global = TestBed.inject(GlobalStore);
    global.setAuthenticated(true);
    global.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    global.setUserState({
      ...OPAL_USER_STATE_MOCK,
      status: 'active',
      business_unit_users: [
        {
          business_unit_id: 44,
          business_unit_user_id: 'BUU-SYNTHETIC',
          permissions: [{ permission_id: 21, permission_name: 'Create' }],
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(OpalMaintenanceService);
  });
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('shares overlapping owners across disposal, reopens without HTTP and forces one retry at a time', () => {
    const first = new CasesCreateCasefileOrderTermsLoadService(service);
    const second = new CasesCreateCasefileOrderTermsLoadService(service);
    first.load();
    second.load();
    const request = http.expectOne(resultsUrl);
    first.dispose();
    expect(request.cancelled).toBe(false);
    request.flush({ refData: [valid] });
    expect(second.state().status).toBe('ready');
    second.dispose();
    const next = new CasesCreateCasefileOrderTermsLoadService(service);
    next.load();
    expect(next.state().records).toEqual([valid]);
    http.expectNone(resultsUrl);
    next.load(true);
    next.load(true);
    http.expectOne(resultsUrl).flush(null, { status: 503, statusText: 'Unavailable' });
    expect(next.state().status).toBe('error');
    next.load(true);
    http.expectOne(resultsUrl).flush({ refData: [{ ...valid, result_title: 'Corrected' }] });
    expect(next.state().records[0].result_title).toBe('Corrected');
    next.dispose();
  });

  it('keeps a valid Result when the order lacks a supported payment frequency', () => {
    const snapshot = TestBed.inject(Router).routerState.snapshot;
    snapshot.root.params = { resultId: 'MAT' };
    const source = TestBed.runInInjectionContext(() =>
      fetchCasesCreateCasefileOrderTermResolver(snapshot.root, snapshot),
    );
    if (!(source instanceof Observable)) throw new Error('Expected observable resolver');
    const next = vi.fn();
    source.subscribe(next);
    http.expectOne(base + 'results/MAT').flush(OPAL_MAINTENANCE_RESULT_DETAILS_MOCK['MAT']);
    expect(next).not.toHaveBeenCalled();
    TestBed.inject(CasesCreateCasefileStore).setOrderDetails({
      applicationId: 1,
      court: null,
      dateOrderMade: null,
      paymentFrequency: 'Monthly',
      dateArrearsLastUpdated: '2026-09-17',
    });
    source.subscribe(next);
    expect(next).toHaveBeenCalledOnce();
    http.expectNone(base + 'results/MAT');
  });

  describe.each(['editor', 'saved draft'])('%s Result resolver', (kind) => {
    const saved = kind === 'saved draft';
    function resolve(initial = true) {
      const snapshot = TestBed.inject(Router).routerState.snapshot;
      const route = snapshot.root;
      route.params = { resultId: 'TEST01', draftCasefileId: '17' };
      route.data = { casefileIntent: 'inputter-view' };
      const resolver = saved ? casesDraftCasefileResolver : fetchCasesCreateCasefileOrderTermResolver;
      const source: unknown = TestBed.runInInjectionContext(() => resolver(route, snapshot));
      if (!(source instanceof Observable)) throw new Error('Expected observable resolver');
      const next = vi.fn();
      const complete = vi.fn();
      source.subscribe({ next, complete });
      if (saved) {
        http
          .expectOne(base + 'draft-casefiles/17')
          .flush(createPersistedCasefileDetail(), { headers: { ETag: '"4"' } });
        if (initial) {
          http.expectOne(base + 'countries').flush({ refData: PERSISTED_CASEFILE_REFERENCES.countries });
          http
            .expectOne(base + 'maintenance-applications?application_group=Create%20Casefile')
            .flush({ refData: PERSISTED_CASEFILE_REFERENCES.applications });
          http.expectOne(base + 'major-creditors?business_unit_id=44').flush(CURRENT_AUTHORITIES_MOCK);
        }
      }
      return { next, complete };
    }

    it.each([
      { result_title: ' ' },
      { result_parameters: null },
      { result_parameters: '{' },
      { result_parameters: '[]' },
    ])('rejects %j and accepts a corrected response without evicting another ID', (bad) => {
      const other = service.getResult('OTHER');
      other.subscribe();
      http.expectOne(base + 'results/OTHER').flush({ ...valid, result_id: 'OTHER' });
      const first = resolve();
      http.expectOne(detailUrl).flush({ ...valid, ...bad });
      expect(first.next).not.toHaveBeenCalled();
      expect(first.complete).toHaveBeenCalledOnce();
      expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
      const second = resolve(false);
      http.expectOne(detailUrl).flush(valid);
      expect(second.next).toHaveBeenCalledOnce();
      expect(service.getResult('OTHER')).toBe(other);
      other.subscribe();
      http.expectNone(base + 'results/OTHER');
    });

    it('reuses valid metadata after a case-specific lookup fails', () => {
      vi.spyOn(TestBed.inject(CasesCreateCasefileOrderTermLookupsService), 'resolve').mockReturnValueOnce(EMPTY);
      const rejected = resolve();
      http.expectOne(detailUrl).flush(valid);
      expect(rejected.next).not.toHaveBeenCalled();
      expect(resolve(false).next).toHaveBeenCalledOnce();
      http.expectNone(detailUrl);
    });

    it.each(['refresh', 'clear'])('ignores a late metadata rejection after %s even for identical bodies', (action) => {
      const old = resolve();
      const late = http.expectOne(detailUrl);
      if (action === 'clear') service.clearReferenceDataCaches();
      const current = service.getResult('TEST01', action === 'refresh');
      current.subscribe();
      const invalid = { ...valid, result_parameters: null };
      http.expectOne(detailUrl).flush(invalid);
      late.flush(invalid);
      expect(old.next).not.toHaveBeenCalled();
      expect(service.getResult('TEST01')).toBe(current);
      current.subscribe();
      http.expectNone(detailUrl);
    });
  });
});
