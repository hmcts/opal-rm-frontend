import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { contentDigestInterceptor } from '@hmcts/opal-frontend-common/interceptors/content-digest';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import {
  GENERIC_HTTP_ERROR_MESSAGE,
  GENERIC_HTTP_ERROR_TITLE,
} from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IOpalMaintenanceApplicationReferenceDataResponse } from '../../../../../services/opal-maintenance-service/interfaces/opal-maintenance-application-reference-data-response.interface';
import { CasesCreateCasefileStore } from '../../../stores/cases-create-casefile.store';
import { CasesDraftCasefileStore } from '../../../../cases-draft/stores/cases-draft-casefile.store';
import { OpalMaintenanceService } from '../../../../../services/opal-maintenance-service/opal-maintenance.service';
import { PERSISTED_CASEFILE_REFERENCES } from '../../../../../services/opal-maintenance-service/mocks/opal-maintenance-draft-casefile-detail.mock';
import { fetchCasesCreateCasefileApplicationsResolver } from './fetch-cases-create-casefile-applications.resolver';

describe('fetchCasesCreateCasefileApplicationsResolver', () => {
  let http: HttpTestingController;
  const setBannerError = vi.fn();
  const resetBannerError = vi.fn();
  const selected = vi.fn();
  const submissionIntent = vi.fn();
  const saved = { ...PERSISTED_CASEFILE_REFERENCES.applications[0], active: false };
  const resolve = (refreshApplications = false) => {
    const snapshot = TestBed.inject(Router).routerState.snapshot;
    snapshot.root.data = { refreshApplications };
    return TestBed.runInInjectionContext(() =>
      fetchCasesCreateCasefileApplicationsResolver(snapshot.root, snapshot),
    ) as Observable<IOpalMaintenanceApplicationReferenceDataResponse>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    selected.mockReturnValue(null);
    submissionIntent.mockReturnValue('create');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: CasesCreateCasefileStore,
          useValue: { orderDetails: selected, submissionIntent },
        },
        { provide: CasesDraftCasefileStore, useValue: { references: () => ({ applications: [saved] }) } },
        provideHttpClient(withInterceptors([httpErrorInterceptor, contentDigestInterceptor, httpRetryInterceptor])),
        provideHttpClientTesting(),
        { provide: GlobalStore, useValue: Object.assign(new GlobalStore(), { setBannerError, resetBannerError }) },
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each([true, false])(
    'keeps saved additions local to the selected case (historical first %s)',
    (historicalFirst) => {
      const client = TestBed.inject(OpalMaintenanceService);
      const url = '/opal-maintenance-service/maintenance-applications?application_group=Create%20Casefile';
      const active = url + '&active=true';
      const provider = { count: 1, refData: [{ ...saved, application_id: 902, active: true }] };
      const history = { count: 1, refData: [saved] };
      const loadHistory = () => {
        client.getMaintenanceApplications(null).subscribe();
        http.expectOne(url).flush(history);
      };
      if (historicalFirst) loadHistory();
      submissionIntent.mockReturnValue('amendment');
      selected.mockReturnValue({ applicationId: saved.application_id });
      const next = vi.fn();
      resolve(true).subscribe(next);
      http.expectOne(active).flush(provider);
      if (!historicalFirst) loadHistory();
      resolve().subscribe(next);
      const expected = { count: 2, refData: [provider.refData[0], saved] };
      expect(next.mock.calls).toEqual([[expected], [expected]]);
      selected.mockReturnValue({ applicationId: 902 });
      resolve().subscribe(next);
      expect(next).toHaveBeenLastCalledWith(provider);
      expect(provider.refData).toHaveLength(1);
      client.getMaintenanceApplications(null).subscribe(next);
      expect(next).toHaveBeenLastCalledWith(history);
      http.expectNone(active);
      http.expectNone(url);
      const corrected = { count: 1, refData: [{ ...saved, active: true }] };
      selected.mockReturnValue({ applicationId: saved.application_id });
      resolve(true).subscribe(next);
      http.expectOne(active).flush(corrected);
      expect(next).toHaveBeenLastCalledWith(corrected);
    },
  );

  it('does not add a previous draft option to a new case with the same selection', () => {
    selected.mockReturnValue({ applicationId: saved.application_id });
    submissionIntent.mockReturnValue('amendment');
    const current = { ...saved, application_id: 902, active: true };
    const next = vi.fn();
    resolve().subscribe(next);
    http
      .expectOne((request) => request.url.endsWith('/maintenance-applications'))
      .flush({ count: 1, refData: [current] });
    expect(next).toHaveBeenLastCalledWith({ count: 2, refData: [current, saved] });
    submissionIntent.mockReturnValue('create');
    resolve().subscribe(next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(next).toHaveBeenLastCalledWith({ count: 1, refData: [current] });
    http.expectNone((request) => request.url.endsWith('/maintenance-applications'));
  });

  it('emits no route data while pending or when empty, then permits a fresh attempt', () => {
    const next = vi.fn();
    const complete = vi.fn();
    resolve().subscribe({ next, complete });
    expect(next).not.toHaveBeenCalled();
    http.expectOne((request) => request.url.endsWith('/maintenance-applications')).flush({ count: 0, refData: [] });

    expect(next).not.toHaveBeenCalled();
    expect(complete).toHaveBeenCalledOnce();
    expect(setBannerError).toHaveBeenCalledWith(
      expect.objectContaining({
        error: true,
        title: GENERIC_HTTP_ERROR_TITLE,
        message: GENERIC_HTTP_ERROR_MESSAGE,
      }),
    );

    resolve().subscribe(next);
    const record = {
      application_id: 901,
      application_code: 'TEST01',
      application_title: 'Synthetic application',
      application_group: 'Create Casefile',
      active: true,
    };
    http
      .expectOne((request) => request.url.endsWith('/maintenance-applications'))
      .flush({ count: 1, refData: [record] });
    expect(next).toHaveBeenCalledWith({ count: 1, refData: [record] });
  });

  it('uses the shared HTTP error handler and propagates the original failure without fabricating usable route data', () => {
    const next = vi.fn();
    const error = vi.fn();
    resolve().subscribe({ next, error });
    http
      .expectOne((request) => request.url.endsWith('/maintenance-applications'))
      .flush(
        {
          title: 'Internal title',
          detail: 'Internal detail',
          operation_id: 'synthetic-reference',
          retriable: true,
        },
        { status: 503, statusText: 'Unavailable' },
      );

    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0][0].error).toEqual({
      title: 'Internal title',
      detail: 'Internal detail',
      operation_id: 'synthetic-reference',
      retriable: true,
    });
    expect(setBannerError).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Internal title',
        message: 'Internal detail',
        operationId: 'synthetic-reference',
      }),
    );
    http.expectNone((request) => request.url.endsWith('/maintenance-applications'));
  });
});
