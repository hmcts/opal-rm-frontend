import type { IOpalMaintenanceDraftCasefileRequest } from './interfaces/opal-maintenance-draft-casefile-request.interface';
import { CURRENT_AUTHORITIES_MOCK as majorCreditors } from './mocks/opal-maintenance-current-authorities.mock';
import { APPLICANT_ACCOUNT_HEADER_MOCK as applicantHeader } from './mocks/opal-maintenance-applicant-account.mock';
import { RESPONDENT_AUTHORITY_MOCKS as authorityMocks } from './mocks/opal-maintenance-respondent-authority.mock';
import { APPLICANT_ACCOUNT_DETAILS_MOCK as applicantDetails } from './mocks/opal-maintenance-applicant-details.mock';
import {
  RESPONDENT_ACCOUNT_PARTY_MOCK,
  RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK,
} from './mocks/opal-maintenance-respondent-party.mock';
import { createPersistedCasefileDetail } from './mocks/opal-maintenance-draft-casefile-detail.mock';
import { httpRetryInterceptor, withoutHttpRetry } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { HttpClient, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { EMPTY, firstValueFrom, take } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IOpalMaintenanceCountryReferenceDataResponse } from './interfaces/opal-maintenance-country-reference-data-response.interface';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
  RESPONDENT_ACCOUNT_ETAG,
  RESPONDENT_ACCOUNT_HEADER_MOCK,
} from './mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from './opal-maintenance.service';

import {
  MAJOR_CREDITOR_ACCOUNT_HEADER_MOCK as majorHeader,
  MAJOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as majorSummary,
} from './mocks/opal-maintenance-major-creditor-account.mock';

describe('OpalMaintenanceService', () => {
  let service: OpalMaintenanceService;
  let http: HttpTestingController;
  const countries: IOpalMaintenanceCountryReferenceDataResponse = {
    count: 1,
    refData: [
      { country_id: 826, cjs_code: 1, country_name: 'United Kingdom', date_used_from: '2020-01-01', active: true },
    ],
  };
  it('reads the current list on every editor entry without disturbing the creation cache', async () => {
    const params = { business_unit_id: 44, active: true, central_authority: true };
    const lookup = '/opal-maintenance-service/major-creditors';
    const creation = firstValueFrom(service.getMajorCreditors(params));
    http.expectOne((req) => req.url === lookup).flush(majorCreditors);
    expect(await creation).toEqual(majorCreditors);
    for (const unit of [44, 44, 9]) {
      const fresh = firstValueFrom(service.getCurrentCentralAuthorities(unit));
      const read = http.expectOne((req) => req.url === lookup);
      expect(read.request.method).toBe('GET');
      expect(read.request.params.toString()).toBe('business_unit_id=' + unit + '&central_authority=true&active=true');
      expect(read.request.cache).toBe('no-store');
      expect(read.request.transferCache).toBe(false);
      read.flush({ count: 0, refData: [] });
      expect((await fresh).refData).toEqual([]);
    }
    expect(await firstValueFrom(service.getMajorCreditors(params))).toEqual(majorCreditors);
    http.expectNone((req) => req.url === lookup);
  });
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([httpErrorInterceptor, httpRetryInterceptor])),
        provideHttpClientTesting(),
        { provide: GlobalStore, useValue: new GlobalStore() },
        { provide: AppInsightsService, useValue: { logException: () => undefined } },
      ],
    });
    service = TestBed.inject(OpalMaintenanceService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('Respondent Authority reads', () => {
    const url = '/opal-maintenance-service/respondent-accounts/11748/authority';
    it.each(Object.entries(authorityMocks))(
      'loads %s through a path-only uncached GET and preserves its ETag',
      async (_name, body) => {
        const result = firstValueFrom(service.getAuthorityDetails(11748));
        const read = http.expectOne(url);
        expect(read.request.method).toBe('GET');
        expect(read.request.params.keys()).toEqual([]);
        expect(read.request.transferCache).toBe(false);
        expect(read.request.cache).toBe('no-store');
        read.flush(body, { headers: { ETag: '"authority-version"' } });
        expect(await result).toEqual({ body, etag: '"authority-version"' });
      },
    );
    it('normalises numeric string IDs and keeps an absent ETag absent', async () => {
      const result = firstValueFrom(service.getAuthorityDetails(11748));
      http.expectOne(url).flush({
        ...authorityMocks.populated,
        respondentAccountId: '11748',
        authority: { ...authorityMocks.populated.authority, centralAuthorityId: '301' },
      });
      expect(await result).toEqual({ body: authorityMocks.populated, etag: null });
    });
    it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects request ID %s before issuing HTTP', (id) => {
      expect(() => service.getAuthorityDetails(id)).toThrow('Invalid respondent account identifier');
      http.expectNone(url);
    });
    it.each([
      { ...authorityMocks.populated, respondentAccountId: 11749 },
      { ...authorityMocks.populated, authority: { centralAuthorityId: 301 } },
      null,
    ])('rejects invalid responses without including their values in the error', async (body) => {
      const result = firstValueFrom(service.getAuthorityDetails(11748));
      const failure = expect(result).rejects.toThrow('Invalid respondent account response');
      http.expectOne(url).flush(body);
      await failure;
    });
    it('propagates failed reads rather than manufacturing an empty authority', async () => {
      const result = firstValueFrom(service.getAuthorityDetails(11748));
      const failure = expect(result).rejects.toMatchObject({ status: 503 });
      http.expectOne(url).flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
      http.expectOne(url).flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
      await failure;
    });
  });
  describe('Applicant full-details reads', () => {
    it('uses a path-only GET and preserves the opaque ETag', async () => {
      const response = firstValueFrom(service.getApplicantAccountDetails(11749, applicantDetails));
      const read = http.expectOne('/opal-maintenance-service/applicant-accounts/11749');
      expect(read.request.params.keys()).toEqual([]);
      expect(read.request.method).toBe('GET');
      read.flush(applicantDetails, { headers: { ETag: '"applicant-opaque"' } });
      expect(await response).toEqual({ body: applicantDetails, etag: '"applicant-opaque"' });
    });
    it('rejects invalid identifiers before a request can be made', () => {
      expect(() => service.getApplicantAccountDetails(0, applicantDetails)).toThrow('Invalid applicant account ID');
    });
  });
  describe('Major Creditor published account reads', () => {
    const root = '/opal-maintenance-service/major-creditor-accounts/11753';
    it('preserves a quoted ETag and keeps a missing one absent', async () => {
      const header = firstValueFrom(service.getMajorCreditorAccountHeaderSummary(11753));
      const summary = firstValueFrom(service.getMajorCreditorAccountAtAGlance(11753));
      http.expectOne(root + '/header-summary').flush(majorHeader, { headers: { ETag: '"account-version"' } });
      http.expectOne(root + '/at-a-glance').flush(majorSummary);
      expect(await header).toEqual({ body: majorHeader, etag: '"account-version"' });
      expect(await summary).toEqual({ body: majorSummary, etag: null });
    });
    it('rejects invalid account identifiers before sending a GET', () => {
      expect(() => service.getMajorCreditorAccountHeaderSummary(0)).toThrow('Invalid major creditor account ID');
    });
    it.each([
      { creditorAccountId: 907 },
      { majorCreditorId: 0 },
      { businessUnitId: null },
      { accountNumber: '' },
      { awaitingPayout: null },
      { organisationName: '' },
    ])('rejects malformed Header field %j', async (override) => {
      const result = firstValueFrom(service.getMajorCreditorAccountHeaderSummary(11753));
      http.expectOne(root + '/header-summary').flush({ ...majorHeader, ...override });
      await expect(result).rejects.toThrow('Invalid major creditor account response');
    });
    it.each([null, { creditorAccountId: 907 }, { address: { lines: [3] } }, { paymentMethod: false }])(
      'rejects malformed At a glance %j',
      async (override) => {
        const result = firstValueFrom(service.getMajorCreditorAccountAtAGlance(11753));
        http.expectOne(root + '/at-a-glance').flush(override === null ? null : { ...majorSummary, ...override });
        await expect(result).rejects.toThrow('Invalid major creditor account response');
      },
    );
  });

  it.each([0, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid Applicant ID %s before requesting either resource',
    (id) => {
      expect(() => service.getApplicantAccountHeaderSummary(id)).toThrow('Invalid applicant account ID');
      expect(() => service.getApplicantAccountAtAGlance(id)).toThrow('Invalid applicant account ID');
    },
  );

  it('loads the selected resource and preserves quoted zero ETag', async () => {
    const body = createPersistedCasefileDetail();
    const loaded = firstValueFrom(service.getDraftCasefile(17));
    const request = http.expectOne('/opal-maintenance-service/draft-casefiles/17');
    expect(request.request.method).toBe('GET');
    expect(request.request.transferCache).toBe(false);
    for (const key of withoutHttpRetry().keys())
      expect(request.request.context.get(key)).toEqual(withoutHttpRetry().get(key));
    request.flush(body, { headers: { ETag: '"0"' } });
    expect(await loaded).toEqual({ draft: body, etag: '"0"' });
  });
  it.each([
    ['ETag', 'opaque-version'],
    ['Etag', 'W/"version-1"'],
    ['ETag', '"9223372036854775808"'],
  ])('preserves the opaque %s header %s from GET', async (header, etag) => {
    const body = createPersistedCasefileDetail();
    const loaded = firstValueFrom(service.getDraftCasefile(17));
    http.expectOne('/opal-maintenance-service/draft-casefiles/17').flush(body, { headers: { [header]: etag } });
    expect(await loaded).toEqual({ draft: body, etag });
  });
  it.each<Record<string, string>>([{}, { ETag: '' }])('rejects GET data with an absent version %j', async (headers) => {
    const loaded = firstValueFrom(service.getDraftCasefile(17));
    const rejected = expect(loaded).rejects.toThrow('Unusable draft casefile data');
    http.expectOne('/opal-maintenance-service/draft-casefiles/17').flush(createPersistedCasefileDetail(), { headers });
    await rejected;
  });
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects invalid selected ID %s before HTTP', (id) => {
    expect(() => service.getDraftCasefile(id)).toThrow('Invalid draft casefile identifier');
    http.expectNone('/opal-maintenance-service/draft-casefiles/' + id);
  });
  it.each([true, false, null])('uses separate country queries/cache for active %s', (active) => {
    service.getCountries(active).subscribe();
    const request = http.expectOne((item) => item.url.endsWith('/countries'));
    expect(request.request.params.get('active')).toBe(active === null ? null : String(active));
    request.flush(countries);
    service.getCountries(active).subscribe();
    http.expectNone((item) => item.url.endsWith('/countries'));
  });
  it('defaults countries to active and separates all historical cache entries', async () => {
    for (const active of [true, false, null]) {
      const response = {
        ...countries,
        refData: countries.refData.map((country) => ({
          ...country,
          country_name: active === true ? country.country_name : `Historical countries (${active})`,
        })),
      };
      const loaded = firstValueFrom(service.getCountries(active));
      const request = http.expectOne((item) => item.url.endsWith('/countries'));
      expect(request.request.params.get('active')).toBe(active === null ? null : String(active));
      request.flush(response);
      expect(await loaded).toEqual(response);
    }
    expect(await firstValueFrom(service.getCountries())).toEqual(countries);
    http.expectNone((item) => item.url.endsWith('/countries'));
  });
  it.each([true, false, null])('retains the application group for active %s', (active) => {
    service.getMaintenanceApplications(active).subscribe();
    const request = http.expectOne((item) => item.url.endsWith('/maintenance-applications'));
    expect(request.request.params.get('active')).toBe(active === null ? null : String(active));
    expect(request.request.params.get('application_group')).toBe('Create Casefile');
    request.flush({ count: 0, refData: [] });
  });
  it('allows the unfiltered historical major-creditor query', () => {
    service.getMajorCreditors({ business_unit_id: 44 }).subscribe();
    const request = http.expectOne((item) => item.url.endsWith('/major-creditors'));
    expect(request.request.params.keys()).toEqual(['business_unit_id']);
    request.flush(majorCreditors);
  });
  it('does not poison the historical country cache after failure', () => {
    let failed = false;
    service.getCountries(null).subscribe({
      error: () => {
        failed = true;
      },
    });
    http.expectOne((item) => item.url.endsWith('/countries')).flush({}, { status: 503, statusText: 'Unavailable' });
    expect(failed).toBe(true);
    service.getCountries(null).subscribe((value) => expect(value).toEqual(countries));
    http.expectOne((item) => item.url.endsWith('/countries')).flush(countries);
  });
  it('rejects unusable GET data without leaking provider content', async () => {
    const loaded = firstValueFrom(service.getDraftCasefile(17));
    http
      .expectOne('/opal-maintenance-service/draft-casefiles/17')
      .flush({ secret: 'Synthetic sensitive data' }, { headers: { ETag: '"1"' } });
    await expect(loaded).rejects.toThrow(new Error('Unusable draft casefile data'));
  });
  it('posts the wire casefile once and returns the server receipt', async () => {
    const { business_unit_id, casefile_type, casefile } = createPersistedCasefileDetail();
    const request: IOpalMaintenanceDraftCasefileRequest = { business_unit_id, casefile_type, casefile };
    const response = firstValueFrom(service.createDraftCasefile(request));
    const post = http.expectOne('/opal-maintenance-service/draft-casefiles');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(request);
    for (const key of withoutHttpRetry().keys())
      expect(post.request.context.get(key)).toEqual(withoutHttpRetry().get(key));
    post.flush({ draft_casefile_id: 123, casefile_status: 'SUBMITTED' }, { status: 201, statusText: 'Created' });
    expect((await response).body).toEqual({ draft_casefile_id: 123, casefile_status: 'SUBMITTED' });
    http.expectNone('/opal-maintenance-service/draft-casefiles');
  });

  it('sends an opaque quoted version in one PUT', async () => {
    const draft = createPersistedCasefileDetail();
    const body = { business_unit_id: 44, casefile: draft.casefile };
    const pending = firstValueFrom(service.replaceDraftCasefile(17, body, '"9007199254740993"'));
    const request = http.expectOne('/opal-maintenance-service/draft-casefiles/17');
    expect(request.request.method).toBe('PUT');
    expect(request.request.headers.get('If-Match')).toBe('"9007199254740993"');
    expect(Object.keys(request.request.body).sort()).toEqual(['business_unit_id', 'casefile']);
    const noRetry = withoutHttpRetry();
    for (const token of noRetry.keys()) expect(request.request.context.get(token)).toEqual(noRetry.get(token));
    request.flush(draft, { status: 200, statusText: 'OK', headers: { ETag: '"9007199254740994"' } });
    expect((await pending).headers.get('ETag')).toBe('"9007199254740994"');
    http.expectNone('/opal-maintenance-service/draft-casefiles/17');
  });
  it.each([
    { business_unit_id: 44, casefile_status: 'DELETED', status_message: 'Synthetic reason\nSecond line' },
    { business_unit_id: 44, casefile_status: 'REJECTED', status_message: 'Synthetic rejection reason' },
    { business_unit_id: 44, casefile_status: 'PUBLISHING_PENDING' },
  ] as const)('PATCHes the supplied $casefile_status decision once', (body) => {
    const success = vi.fn();
    const etag = 'opaque-saved-version';
    service.patchDraftCasefile(17, body, etag).subscribe(success);
    const req = http.expectOne('/opal-maintenance-service/draft-casefiles/17');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.headers.get('If-Match')).toBe(etag);
    expect(req.request.body).toEqual(body);
    const noRetry = withoutHttpRetry();
    for (const token of noRetry.keys()) expect(req.request.context.get(token)).toEqual(noRetry.get(token));
    const draft = createPersistedCasefileDetail();
    draft.casefile_status = body.casefile_status;
    req.flush(draft, { headers: { ETag: 'opaque-next-version' } });
    const response = success.mock.calls[0][0];
    expect(response).toBeInstanceOf(HttpResponse);
    expect(response.body).toEqual(draft);
    expect(response.headers.get('ETag')).toBe('opaque-next-version');
    http.expectNone((request) => request.method === 'PATCH');
  });
  it('rejects an unsafe PATCH ID or absent version before dispatch', () => {
    const request = { business_unit_id: 44, casefile_status: 'DELETED' as const, status_message: 'Synthetic reason' };
    expect(() => service.patchDraftCasefile(0, request, '"0"')).toThrow('Invalid draft casefile identifier');
    expect(() => service.patchDraftCasefile(17, request, '')).toThrow('Unusable saved casefile version');
    http.expectNone((candidate) => candidate.method === 'PATCH');
  });
  it('does not replay a failed checker decision', async () => {
    const pending = firstValueFrom(
      service.patchDraftCasefile(
        17,
        { business_unit_id: 44, casefile_status: 'DELETED', status_message: 'Synthetic reason' },
        '"0"',
      ),
    );
    const failed = expect(pending).rejects.toBeDefined();
    http
      .expectOne('/opal-maintenance-service/draft-casefiles/17')
      .flush({}, { status: 503, statusText: 'Unavailable' });
    await failed;
    http.expectNone((request) => request.method === 'PATCH');
  });
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects invalid replacement ID %s before HTTP', (id) => {
    expect(() =>
      service.replaceDraftCasefile(
        id,
        { business_unit_id: 44, casefile: createPersistedCasefileDetail().casefile },
        '"1"',
      ),
    ).toThrow('Invalid draft casefile identifier');
    http.expectNone(() => true);
  });
  it('rejects an absent replacement version before HTTP', () => {
    expect(() =>
      service.replaceDraftCasefile(
        17,
        { business_unit_id: 44, casefile: createPersistedCasefileDetail().casefile },
        '',
      ),
    ).toThrow('Unusable saved casefile version');
    http.expectNone(() => true);
  });
  it.each(['opaque-version', 'W/"version-1"'])('preserves the opaque replacement version %s', (etag) => {
    service
      .replaceDraftCasefile(17, { business_unit_id: 44, casefile: createPersistedCasefileDetail().casefile }, etag)
      .subscribe();
    const request = http.expectOne('/opal-maintenance-service/draft-casefiles/17');
    expect(request.request.headers.get('If-Match')).toBe(etag);
    request.flush(createPersistedCasefileDetail());
  });
  it('does not replay a failed replacement', async () => {
    const pending = firstValueFrom(
      service.replaceDraftCasefile(
        17,
        { business_unit_id: 44, casefile: createPersistedCasefileDetail().casefile },
        '"0"',
      ),
    );
    const failed = expect(pending).rejects.toBeDefined();
    http
      .expectOne('/opal-maintenance-service/draft-casefiles/17')
      .flush({}, { status: 412, statusText: 'Precondition Failed' });
    await failed;
    http.expectNone('/opal-maintenance-service/draft-casefiles/17');
  });

  describe('draft casefile collections', () => {
    const params = {
      business_unit_id: 44 as const,
      submitted_by: 'BUU-SYNTHETIC',
      casefile_status: 'SUBMITTED,RESUBMITTED',
    };
    const identity = { businessUnitId: 44 as const, submittedBy: 'BUU-SYNTHETIC' };
    const expectCollection = () =>
      http.expectOne((request) => request.url === '/opal-maintenance-service/draft-casefiles');
    const expectManualRetry = (context: ReturnType<typeof withoutHttpRetry>) => {
      for (const key of withoutHttpRetry().keys()) expect(context.get(key)).toEqual(withoutHttpRetry().get(key));
    };

    it.each(['list', 'count'] as const)('disables retries for %s', async (kind) => {
      const pending = firstValueFrom(
        kind === 'list' ? service.getDraftCasefiles(params) : service.getDraftCasefileCount(params),
      );
      const get = expectCollection();
      expectManualRetry(get.request.context);
      get.flush(kind === 'list' ? { count: 0, summaries: [] } : { count: 0 });
      await pending;
    });

    it('consults the full selected list with BU user scope and manual retry only', async () => {
      const pending = firstValueFrom(service.getDraftCasefiles(params));
      const get = expectCollection();
      expect(get.request.method).toBe('GET');
      expect(get.request.params.keys().sort()).toEqual(['business_unit_id', 'casefile_status', 'submitted_by']);
      expect(get.request.params.get('business_unit_id')).toBe('44');
      expect(get.request.params.get('submitted_by')).toBe('BUU-SYNTHETIC');
      expect(get.request.params.get('casefile_status')).toBe('SUBMITTED,RESUBMITTED');
      expectManualRetry(get.request.context);
      get.flush({ count: 0, summaries: [] });
      expect(await pending).toEqual({ count: 0, summaries: [] });
    });

    it.each([
      { casefile_status_from_date: '2026-09-01T00:00:00Z' },
      { casefile_status_to_date: '2026-10-01T00:00:00Z' },
      { casefile_status_from_date: '2026-09-01T00:00:00Z', casefile_status_to_date: '2026-10-01T00:00:00Z' },
    ])('includes only provided optional date filters: %j', async (dates) => {
      const pending = firstValueFrom(service.getDraftCasefiles({ ...params, ...dates }));
      const get = expectCollection();
      expect(get.request.params.keys().sort()).toEqual([...Object.keys(params), ...Object.keys(dates)].sort());
      for (const [key, value] of Object.entries(dates)) expect(get.request.params.get(key)).toBe(value);
      get.flush({ count: 0, summaries: [] });
      await pending;
    });

    it.each(['REJECTED', 'PUBLISHING_FAILED'])(
      'consults checker count %s with no dates and no automatic retry',
      async (status) => {
        const pending = firstValueFrom(
          service.getDraftCasefileCount({
            business_unit_id: 44,
            not_submitted_by: 'BUU-CHECKER',
            casefile_status: status,
          }),
        );
        const get = expectCollection();
        expect(get.request.method).toBe('GET');
        expect(get.request.params.keys().sort()).toEqual([
          'business_unit_id',
          'casefile_status',
          'not_submitted_by',
          'restrict',
        ]);
        expect(get.request.params.get('business_unit_id')).toBe('44');
        expect(get.request.params.get('not_submitted_by')).toBe('BUU-CHECKER');
        expect(get.request.params.get('casefile_status')).toBe(status);
        expect(get.request.params.get('restrict')).toBe('counts');
        expectManualRetry(get.request.context);
        get.flush({ count: 101 });
        expect(await pending).toEqual({ count: 101 });
      },
    );
    it('consults a checker list with exclusion and inclusive date filters', async () => {
      const pending = firstValueFrom(
        service.getDraftCasefiles({
          business_unit_id: 44,
          not_submitted_by: 'BUU-CHECKER',
          casefile_status: 'DELETED',
          casefile_status_from_date: '2026-09-30',
          casefile_status_to_date: '2026-10-06',
        }),
      );
      const get = expectCollection();
      expect(get.request.params.keys().sort()).toEqual([
        'business_unit_id',
        'casefile_status',
        'casefile_status_from_date',
        'casefile_status_to_date',
        'not_submitted_by',
      ]);
      expect(get.request.params.get('not_submitted_by')).toBe('BUU-CHECKER');
      expect(get.request.params.get('business_unit_id')).toBe('44');
      expect(get.request.params.get('casefile_status')).toBe('DELETED');
      expect(get.request.params.get('casefile_status_from_date')).toBe('2026-09-30');
      expect(get.request.params.get('casefile_status_to_date')).toBe('2026-10-06');
      expectManualRetry(get.request.context);
      get.flush({ count: 0, summaries: [] });
      expect(await pending).toEqual({ count: 0, summaries: [] });
    });

    it('counts rejected work without retrieving summaries', async () => {
      const pending = firstValueFrom(service.getRejectedDraftCasefileCount(identity));
      const get = expectCollection();
      expect(get.request.method).toBe('GET');
      expect(get.request.params.keys().sort()).toEqual([
        'business_unit_id',
        'casefile_status',
        'restrict',
        'submitted_by',
      ]);
      expect(get.request.params.get('business_unit_id')).toBe('44');
      expect(get.request.params.get('submitted_by')).toBe('BUU-SYNTHETIC');
      expect(get.request.params.get('casefile_status')).toBe('REJECTED');
      expect(get.request.params.get('restrict')).toBe('counts');
      expectManualRetry(get.request.context);
      get.flush({ count: 107 });
      expect(await pending).toEqual({ count: 107 });
    });

    it.each(['list', 'count'])('fetches %s afresh for each subscription', async (operation) => {
      const source =
        operation === 'list' ? service.getDraftCasefiles(params) : service.getRejectedDraftCasefileCount(identity);
      for (let attempt = 0; attempt < 2; attempt++) {
        const pending = firstValueFrom(source);
        const response = operation === 'list' ? { count: 0, summaries: [] } : { count: 0 };
        expectCollection().flush(response);
        expect(await pending).toEqual(response);
      }
    });

    it.each([401, 403, 500])('propagates HTTP %s from both collection operations without retry', async (status) => {
      for (const source of [service.getDraftCasefiles(params), service.getRejectedDraftCasefileCount(identity)]) {
        const pending = firstValueFrom(source);
        const assertion = expect(pending).rejects.toMatchObject({ status });
        expectCollection().flush({ detail: 'Unavailable' }, { status, statusText: 'Unavailable' });
        await assertion;
        http.expectNone((request) => request.url === '/opal-maintenance-service/draft-casefiles');
      }
    });

    it('rejects malformed wrappers from both HTTP boundaries', async () => {
      for (const source of [service.getDraftCasefiles(params), service.getRejectedDraftCasefileCount(identity)]) {
        const pending = firstValueFrom(source);
        const assertion = expect(pending).rejects.toThrow('Invalid draft casefile');
        expectCollection().flush({ count: -1 });
        await assertion;
      }
    });
  });

  it('replays active order terms for subsequent subscriptions and preserves server ordering', () => {
    const results = {
      count: 2,
      refData: [
        { result_id: 'TERM02', result_title: 'Additional maintenance' },
        { result_id: 'TERM01', result_title: 'Maintenance' },
      ],
    };
    const source = service.getResults({ order_term: true, active: true });
    source.subscribe((response) => expect(response).toEqual(results));
    const request = http.expectOne('/opal-maintenance-service/results?order_term=true&active=true');
    expect(request.request.method).toBe('GET');
    const noRetry = withoutHttpRetry();
    for (const token of noRetry.keys()) {
      expect(request.request.context.get(token)).toEqual(noRetry.get(token));
    }
    request.flush(results);
    source.subscribe((response) => expect(response).toEqual(results));
    http.expectNone(request.request.urlWithParams);
  });

  it('returns an empty Results response without fixture fallback and fetches again on re-entry', () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      service.getResults({ order_term: true, active: true }).subscribe((response) => {
        expect(response).toEqual({ count: 0, refData: [] });
      });
      http.expectOne('/opal-maintenance-service/results?order_term=true&active=true').flush({ count: 0, refData: [] });
    }
  });

  it('propagates Results failures and allows an explicit retry', () => {
    let failed = false;
    service.getResults({ order_term: true, active: true }).subscribe({
      error: (error) => {
        failed = true;
        expect(error.status).toBe(503);
      },
    });
    http
      .expectOne('/opal-maintenance-service/results?order_term=true&active=true')
      .flush({ detail: 'Unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    expect(failed).toBe(true);
    service.getResults({ order_term: true, active: true }).subscribe((response) => {
      expect(response).toEqual({ count: 0, refData: [] });
    });
    http.expectOne('/opal-maintenance-service/results?order_term=true&active=true').flush({ count: 0, refData: [] });
  });

  it('replays Result detail with an encoded identifier and no automatic retry', () => {
    const detail = { result_id: 'A/B', result_title: 'Maintenance', result_parameters: '[]' };
    const source = service.getResult('A/B');
    source.subscribe((response) => expect(response).toEqual(detail));
    const request = http.expectOne('/opal-maintenance-service/results/A%2FB');
    expect(request.request.method).toBe('GET');
    for (const token of withoutHttpRetry().keys()) {
      expect(request.request.context.get(token)).toEqual(withoutHttpRetry().get(token));
    }
    request.flush(detail);
    source.subscribe((response) => expect(response).toEqual(detail));
    http.expectNone(request.request.urlWithParams);
  });

  it('preserves null metadata without substituting a fixture', () => {
    const detail = { result_id: 'MAT', result_title: 'Maintenance', result_parameters: null };
    service.getResult('MAT').subscribe((response) => expect(response).toEqual(detail));
    http.expectOne('/opal-maintenance-service/results/MAT').flush(detail);
  });

  it.each([404, 503])('propagates detail HTTP %s and allows a fresh request', (status) => {
    let failure: number | undefined;
    service.getResult('MAT').subscribe({ error: (error) => (failure = error.status) });
    http
      .expectOne('/opal-maintenance-service/results/MAT')
      .flush({ detail: 'Unavailable' }, { status, statusText: 'Unavailable' });
    expect(failure).toBe(status);
    const detail = { result_id: 'MAT', result_title: 'Maintenance', result_parameters: '[]' };
    service.getResult('MAT').subscribe((response) => expect(response).toEqual(detail));
    http.expectOne('/opal-maintenance-service/results/MAT').flush(detail);
  });

  it('requests active Create Casefile applications afresh on each entry', () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      service.getMaintenanceApplications().subscribe((response) => expect(response.refData).toEqual([]));
      const request = http.expectOne((req) => req.url === '/opal-maintenance-service/maintenance-applications');
      expect(request.request.method).toBe('GET');
      expect(request.request.params.get('application_group')).toBe('Create Casefile');
      expect(request.request.params.get('active')).toBe('true');
      request.flush({ count: 0, refData: [] });
    }
  });

  it('shares one Countries request for an identical active flag', () => {
    const parent = TestBed.inject(Injector);
    const firstChild = Injector.create({ providers: [], parent });
    const secondChild = Injector.create({ providers: [], parent });
    expect(firstChild.get(OpalMaintenanceService)).toBe(service);
    expect(secondChild.get(OpalMaintenanceService)).toBe(service);
    firstChild.destroy();
    secondChild.destroy();
    const first = service.getCountries(true);
    const second = service.getCountries(true);
    expect(first).toBe(second);
    first.subscribe();
    second.subscribe();
    http.expectOne('/opal-maintenance-service/countries?active=true').flush(countries);
  });

  it('uses separate Countries cache entries for true and false', () => {
    const activeCountries = service.getCountries(true);
    const inactiveCountries = service.getCountries(false);
    expect(activeCountries).not.toBe(inactiveCountries);
    activeCountries.subscribe();
    inactiveCountries.subscribe();
    http.expectOne('/opal-maintenance-service/countries?active=true').flush(countries);
    http.expectOne('/opal-maintenance-service/countries?active=false').flush(countries);
  });

  it('retries the cached Countries source after an earlier error', () => {
    const result = service.getCountries(true);
    result.subscribe({ error: () => undefined });
    http
      .expectOne('/opal-maintenance-service/countries?active=true')
      .flush({ detail: 'Unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    result.subscribe((response) => expect(response).toEqual(countries));
    http.expectOne('/opal-maintenance-service/countries?active=true').flush(countries);
  });

  it('does not retain an empty Countries response in the cache', () => {
    const first = service.getCountries(true);
    first.subscribe();
    http.expectOne('/opal-maintenance-service/countries?active=true').flush({ count: 0, refData: [] });

    const second = service.getCountries(true);
    expect(second).not.toBe(first);
    second.subscribe((response) => expect(response).toEqual(countries));
    http.expectOne('/opal-maintenance-service/countries?active=true').flush(countries);
  });

  it('does not let an older empty Countries request evict its replacement when it completes', () => {
    let replacement: ReturnType<OpalMaintenanceService['getCountries']> | undefined;
    service.getCountries(true).subscribe({
      next: () => {
        replacement = service.getCountries(true);
        replacement.subscribe();
      },
    });
    http.expectOne('/opal-maintenance-service/countries?active=true').flush({ count: 0, refData: [] });

    expect(replacement).toBeDefined();
    expect(service.getCountries(true)).toBe(replacement);
    http.expectOne('/opal-maintenance-service/countries?active=true').flush(countries);
  });

  it('issues a fresh Countries request after the error interceptor consumes a retriable conflict', () => {
    const first = service.getCountries(true);
    first.subscribe();
    http
      .expectOne('/opal-maintenance-service/countries?active=true')
      .flush(
        { title: 'Countries unavailable', status: 409, detail: 'Try again', retriable: true },
        { status: 409, statusText: 'Conflict' },
      );

    const second = service.getCountries(true);
    expect(second).not.toBe(first);
    second.subscribe((response) => expect(response).toEqual(countries));
    http.expectOne('/opal-maintenance-service/countries?active=true').flush(countries);
  });

  it('serializes all Major Creditor filters and shares the identical observable', () => {
    const params = { business_unit_id: 44, central_authority: true, active: true };
    const first = service.getMajorCreditors(params);
    const second = service.getMajorCreditors({ ...params });
    expect(first).toBe(second);
    first.subscribe();
    second.subscribe();
    http
      .expectOne('/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=true&active=true')
      .flush(majorCreditors);
  });

  it('serializes false Major Creditor filters explicitly', () => {
    service.getMajorCreditors({ business_unit_id: 44, central_authority: false, active: false }).subscribe();
    const request = http.expectOne(
      '/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=false&active=false',
    );
    expect(request.request.params.get('central_authority')).toBe('false');
    expect(request.request.params.get('active')).toBe('false');
    request.flush(majorCreditors);
  });

  it('omits undefined optional Major Creditor filters', () => {
    service.getMajorCreditors({ business_unit_id: 44, central_authority: undefined, active: undefined }).subscribe();
    const request = http.expectOne('/opal-maintenance-service/major-creditors?business_unit_id=44');
    expect(request.request.params.has('central_authority')).toBe(false);
    expect(request.request.params.has('active')).toBe(false);
    request.flush(majorCreditors);
  });

  it('separates false, true, omitted, and Business Unit Major Creditor cache keys', () => {
    const calls = [
      { params: { business_unit_id: 44 }, url: '/opal-maintenance-service/major-creditors?business_unit_id=44' },
      {
        params: { business_unit_id: 44, central_authority: false },
        url: '/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=false',
      },
      {
        params: { business_unit_id: 44, central_authority: true },
        url: '/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=true',
      },
      { params: { business_unit_id: 78 }, url: '/opal-maintenance-service/major-creditors?business_unit_id=78' },
    ] as const;
    const requests = calls.map(({ params }) => service.getMajorCreditors(params));
    expect(new Set(requests).size).toBe(calls.length);
    requests.forEach((request) => request.subscribe());
    calls.forEach(({ url }) => http.expectOne(url).flush(majorCreditors));
  });

  it('retries the cached cold source after an earlier Major Creditor error', () => {
    const result = service.getMajorCreditors({ business_unit_id: 44, active: true });
    result.subscribe({ error: () => undefined });
    http
      .expectOne('/opal-maintenance-service/major-creditors?business_unit_id=44&active=true')
      .flush({ detail: 'Unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    const retry = service.getMajorCreditors({ business_unit_id: 44, active: true });
    expect(retry).not.toBe(result);
    retry.subscribe((response) => expect(response).toEqual(majorCreditors));
    http.expectOne('/opal-maintenance-service/major-creditors?business_unit_id=44&active=true').flush(majorCreditors);
  });

  it('preserves a successful Major Creditor response after a take-one consumer unsubscribes', async () => {
    const params = { business_unit_id: 44, central_authority: false, active: true };
    const nonCentralMajorCreditors = {
      count: 1,
      refData: [{ ...majorCreditors.refData[0], central_authority: false }],
    };
    const responsePromise = firstValueFrom(service.getMajorCreditors(params).pipe(take(1)));
    http
      .expectOne('/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=false&active=true')
      .flush(nonCentralMajorCreditors);
    expect(await responsePromise).toEqual(nonCentralMajorCreditors);

    expect(await firstValueFrom(service.getMajorCreditors(params))).toEqual(nonCentralMajorCreditors);
    http.expectNone((request) => request.url === '/opal-maintenance-service/major-creditors');
  });

  it('cancels a pending Major Creditor request when its final subscriber unsubscribes', () => {
    const result = service.getMajorCreditors({ business_unit_id: 44, central_authority: false, active: true });
    const first = result.subscribe();
    const second = result.subscribe();
    const request = http.expectOne(
      '/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=false&active=true',
    );
    first.unsubscribe();
    expect(request.cancelled).toBe(false);
    second.unsubscribe();
    expect(request.cancelled).toBe(true);
  });

  it('evicts a Major Creditor source that completes without a response', () => {
    vi.spyOn(TestBed.inject(HttpClient), 'get').mockReturnValue(EMPTY);
    const params = { business_unit_id: 44, central_authority: false, active: true };
    const first = service.getMajorCreditors(params);
    first.subscribe();
    expect(service.getMajorCreditors(params)).not.toBe(first);
  });

  it('does not retain an empty Major Creditor response in the cache', () => {
    const params = { business_unit_id: 44, central_authority: true, active: true };
    const url = '/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=true&active=true';
    const first = service.getMajorCreditors(params);
    first.subscribe();
    http.expectOne(url).flush({ count: 0, refData: [] });

    const second = service.getMajorCreditors(params);
    expect(second).not.toBe(first);
    second.subscribe((response) => expect(response).toEqual(majorCreditors));
    http.expectOne(url).flush(majorCreditors);
  });

  it('issues a fresh Major Creditor request after the error interceptor consumes a retriable conflict', () => {
    const params = { business_unit_id: 44, central_authority: true, active: true };
    const url = '/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=true&active=true';
    const first = service.getMajorCreditors(params);
    first.subscribe();
    http
      .expectOne(url)
      .flush(
        { title: 'Major Creditors unavailable', status: 409, detail: 'Try again', retriable: true },
        { status: 409, statusText: 'Conflict' },
      );

    const second = service.getMajorCreditors(params);
    expect(second).not.toBe(first);
    second.subscribe((response) => expect(response).toEqual(majorCreditors));
    http.expectOne(url).flush(majorCreditors);
  });

  it('does not let an original Major Creditor response overwrite its replacement after cache clear', async () => {
    const params = { business_unit_id: 44, central_authority: true, active: true };
    const url = '/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=true&active=true';
    const originalResponse = structuredClone(majorCreditors);
    originalResponse.refData[0].name = 'Stale original';
    const replacementResponse = structuredClone(majorCreditors);
    replacementResponse.refData[0].name = 'Current replacement';
    service.getMajorCreditors(params).subscribe();
    service.clearReferenceDataCaches();
    service.getMajorCreditors(params).subscribe();
    const requests = http.match(url);

    requests[1].flush(replacementResponse);
    requests[0].flush(originalResponse);

    expect(await firstValueFrom(service.getMajorCreditors(params))).toEqual(replacementResponse);
    http.expectNone(url);
  });

  it('does not let an original Major Creditor error evict its replacement after cache clear', () => {
    const params = { business_unit_id: 44, central_authority: true, active: true };
    const url = '/opal-maintenance-service/major-creditors?business_unit_id=44&central_authority=true&active=true';
    service.getMajorCreditors(params).subscribe({ error: () => undefined });
    service.clearReferenceDataCaches();
    const replacement = service.getMajorCreditors(params);
    replacement.subscribe();
    const requests = http.match(url);

    requests[0].flush({ title: 'Stale failure' }, { status: 503, statusText: 'Service Unavailable' });

    expect(service.getMajorCreditors(params)).toBe(replacement);
    requests[1].flush(majorCreditors);
  });

  describe('Respondent account reads', () => {
    const accountId = RESPONDENT_ACCOUNT_HEADER_MOCK.respondentAccountId;
    const root = '/opal-maintenance-service/respondent-accounts/' + accountId;
    const headerUrl = root + '/header-summary';
    const summaryUrl = root + '/at-a-glance';

    const relationshipId = RESPONDENT_ACCOUNT_HEADER_MOCK.respondentAccountPartyId;
    const partyUrl = root + '/respondent-account-party';

    it.each([
      RESPONDENT_ACCOUNT_PARTY_MOCK,
      RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK,
      { ...RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK, aliases: [] },
    ])('reads the account-only party URI and preserves the opaque ETag', async (body) => {
      const result = firstValueFrom(service.getRespondentDetails(accountId, relationshipId));
      const read = http.expectOne({ method: 'GET', url: partyUrl });
      expect(read.request.cache).toBe('no-store');
      read.flush(body, { headers: { ETag: '"party-etag"' } });
      await expect(result).resolves.toEqual({ body, etag: '"party-etag"' });
    });

    it.each([
      { respondentAccountId: String(accountId) },
      { respondentAccountPartyId: String(relationshipId) },
      { partyId: String(RESPONDENT_ACCOUNT_PARTY_MOCK.partyId) },
      {
        respondentAccountId: String(accountId),
        respondentAccountPartyId: String(relationshipId),
        partyId: String(RESPONDENT_ACCOUNT_PARTY_MOCK.partyId),
      },
    ])('normalises decimal-string party identifiers before checking the Header context (%j)', async (wireIds) => {
      const body = { ...RESPONDENT_ACCOUNT_PARTY_MOCK, ...wireIds };
      const result = firstValueFrom(service.getRespondentDetails(accountId, relationshipId));
      http.expectOne(partyUrl).flush(body, { headers: { ETag: '"opaque-party-tag"' } });
      await expect(result).resolves.toEqual({ body: RESPONDENT_ACCOUNT_PARTY_MOCK, etag: '"opaque-party-tag"' });
      expect(body).toEqual({ ...RESPONDENT_ACCOUNT_PARTY_MOCK, ...wireIds });
    });

    it.each([
      null,
      [],
      'Synthetic Respondent',
      { ...RESPONDENT_ACCOUNT_PARTY_MOCK, respondentAccountId: String(accountId + 1) },
      { ...RESPONDENT_ACCOUNT_PARTY_MOCK, respondentAccountPartyId: String(relationshipId + 1) },
      { ...RESPONDENT_ACCOUNT_PARTY_MOCK, partyId: '0' },
      { ...RESPONDENT_ACCOUNT_PARTY_MOCK, respondentAccountId: '9007199254740993' },
      { ...RESPONDENT_ACCOUNT_PARTY_MOCK, respondentAccountPartyId: '1e3' },
      { ...RESPONDENT_ACCOUNT_PARTY_MOCK, partyId: ' ' },
      { ...RESPONDENT_ACCOUNT_PARTY_MOCK, respondentAccountId: '011748' },
    ])('rejects malformed or mismatched party identifiers after normalisation (%j)', async (body) => {
      const result = firstValueFrom(service.getRespondentDetails(accountId, relationshipId));
      http.expectOne(partyUrl).flush(body);
      await expect(result).rejects.toThrow('Invalid respondent account response');
    });

    it('rejects invalid account and relationship IDs without calling the API', () => {
      expect(() => service.getRespondentDetails(0, relationshipId)).toThrow('Invalid respondent account identifier');
      expect(() => service.getRespondentDetails(accountId, 0)).toThrow('Invalid respondent account party identifier');
      http.expectNone((request) => request.url.startsWith(root));
    });

    it.each([
      { respondentAccountId: accountId + 1 },
      { respondentAccountPartyId: relationshipId + 1 },
      { partyId: 0 },
      { employment: [] },
      { thirdParty: { name: '' } },
      { age: -1 },
      { dateOfBirth: '2026-02-30' },
      { aliases: Array.from({ length: 6 }, (_, i) => ({ aliasId: i + 1, sequence: i + 1, surname: 'Example' })) },
      { aliases: [{ aliasId: 1, sequence: 6, surname: 'Example' }] },
      { restricted: 'true' },
    ])('rejects invalid party data', async (invalid) => {
      const result = firstValueFrom(service.getRespondentDetails(accountId, relationshipId));
      http.expectOne(partyUrl).flush({ ...RESPONDENT_ACCOUNT_PARTY_MOCK, ...invalid });
      await expect(result).rejects.toThrow('Invalid respondent account response');
    });

    it('makes fresh GETs for the Header and Summary and preserves their ETag values', async () => {
      const header = firstValueFrom(service.getRespondentAccountHeaderSummary(accountId));
      const summary = firstValueFrom(service.getRespondentAccountAtAGlance(accountId));

      const headerRequest = http.expectOne({ method: 'GET', url: headerUrl });
      const summaryRequest = http.expectOne({ method: 'GET', url: summaryUrl });
      for (const { request } of [headerRequest, summaryRequest]) {
        expect(request.cache).toBe('no-store');
        expect(request.transferCache).toBe(false);
        expect(request.headers.has('If-None-Match')).toBe(false);
      }
      headerRequest.flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { eTaG: RESPONDENT_ACCOUNT_ETAG } });
      summaryRequest.flush(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK);

      await expect(header).resolves.toEqual({ body: RESPONDENT_ACCOUNT_HEADER_MOCK, etag: RESPONDENT_ACCOUNT_ETAG });
      await expect(summary).resolves.toEqual({ body: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, etag: null });

      const nextHeader = firstValueFrom(service.getRespondentAccountHeaderSummary(accountId));
      http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
      await expect(nextHeader).resolves.toEqual({ body: RESPONDENT_ACCOUNT_HEADER_MOCK, etag: null });
    });

    it.each(['REMO Out', 'REMO Out (CMS)', null])('accepts a Completed Header with case type %s', async (caseType) => {
      const body = {
        ...RESPONDENT_ACCOUNT_HEADER_MOCK,
        caseType,
        accountStatus: { code: 'C', display: 'Completed' },
      };
      const result = firstValueFrom(service.getRespondentAccountHeaderSummary(accountId));
      http.expectOne(headerUrl).flush(body);
      await expect(result).resolves.toEqual({ body, etag: null });
    });

    it('accepts a summary with optional data omitted', async () => {
      const body = {
        ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
        respondent: { name: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK.respondent.name },
        applicant: null,
        comment: null,
      };
      const result = firstValueFrom(service.getRespondentAccountAtAGlance(accountId));
      http.expectOne(summaryUrl).flush(body);
      await expect(result).resolves.toEqual({ body, etag: null });
    });

    it('accepts a Summary linked to an organisational Applicant', async () => {
      const body = {
        ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
        applicant: { kind: 'organisation', accountId: 41748, organisationName: 'Example Organisation' },
      };
      const result = firstValueFrom(service.getRespondentAccountAtAGlance(accountId));
      http.expectOne(summaryUrl).flush(body);
      await expect(result).resolves.toEqual({ body, etag: null });
    });

    it.each([
      null,
      {},
      { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountId: accountId + 1 },
      { ...RESPONDENT_ACCOUNT_HEADER_MOCK, caseType: 'Unknown' },
      { ...RESPONDENT_ACCOUNT_HEADER_MOCK, caseType: undefined },
      { ...RESPONDENT_ACCOUNT_HEADER_MOCK, arrears: '125.50' },
      { ...RESPONDENT_ACCOUNT_HEADER_MOCK, arrearsUpdatedDate: '2026-02-30' },
      { ...RESPONDENT_ACCOUNT_HEADER_MOCK, accountStatus: { code: 'C', display: 'Live' } },
    ])('rejects an invalid successful Header response without issuing a retry', async (body) => {
      const result = firstValueFrom(service.getRespondentAccountHeaderSummary(accountId));
      const rejection = expect(result).rejects.toThrow('Invalid respondent account response');
      http.expectOne(headerUrl).flush(body, { status: 200, statusText: 'OK' });
      await rejection;
      http.expectNone(headerUrl);
    });

    it.each([
      { reason: 'a missing Respondent', fields: { respondent: null } },
      {
        reason: 'a negative age',
        fields: { respondent: { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK.respondent, age: -1 } },
      },
      {
        reason: 'an invalid Applicant ID',
        fields: { applicant: { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK.applicant, accountId: 0 } },
      },
      {
        reason: 'an unknown Applicant kind',
        fields: { applicant: { kind: 'unknown', accountId: 41748, organisationName: 'Example Organisation' } },
      },
      {
        reason: 'an empty Applicant organisation name',
        fields: { applicant: { kind: 'organisation', accountId: 41748, organisationName: ' ' } },
      },
    ])('rejects a successful Summary response with $reason without issuing a retry', async ({ fields }) => {
      const result = firstValueFrom(service.getRespondentAccountAtAGlance(accountId));
      const rejection = expect(result).rejects.toThrow('Invalid respondent account response');
      http.expectOne(summaryUrl).flush({ ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, ...fields });
      await rejection;
      http.expectNone(summaryUrl);
    });

    it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects invalid account ID %s before HTTP', (id) => {
      expect(() => service.getRespondentAccountHeaderSummary(id)).toThrow('Invalid respondent account identifier');
      expect(() => service.getRespondentAccountAtAGlance(id)).toThrow('Invalid respondent account identifier');
      http.expectNone((request) => request.url.includes('/respondent-accounts/'));
    });

    it.each([408, 502, 503, 504])('retries transient status %i once using the shared policy', async (status) => {
      const problem = { retriable: true, title: 'Summary unavailable', detail: 'Try the summary again.' };
      const result = firstValueFrom(service.getRespondentAccountAtAGlance(accountId));
      const rejection = expect(result).rejects.toMatchObject({ status, error: problem });
      http.expectOne(summaryUrl).flush(problem, { status, statusText: 'Unavailable' });
      http.expectOne(summaryUrl).flush(problem, { status, statusText: 'Unavailable' });
      await rejection;

      http.expectNone(summaryUrl);
      expect(TestBed.inject(GlobalStore).bannerError()).toMatchObject({
        error: true,
        title: problem.title,
        message: problem.detail,
      });
    });

    it('lets the shared interceptor navigate after a non-retryable permission denial', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const problem = { retriable: false, title: 'Permission denied' };
      const result = firstValueFrom(service.getRespondentAccountHeaderSummary(accountId));
      const rejection = expect(result).rejects.toMatchObject({ status: 403, error: problem });
      http.expectOne(headerUrl).flush(problem, { status: 403, statusText: 'Forbidden' });
      await rejection;

      expect(navigate).toHaveBeenCalledExactlyOnceWith(['/error/permission-denied']);
      http.expectNone(headerUrl);
    });
  });
  it('cancels a pending Countries request only after its last subscriber leaves', () => {
    const result = service.getCountries();
    const first = result.subscribe();
    const second = result.subscribe();
    const request = http.expectOne('/opal-maintenance-service/countries?active=true');
    first.unsubscribe();
    expect(request.cancelled).toBe(false);
    second.unsubscribe();
    expect(request.cancelled).toBe(true);
  });

  it('retains completed Countries data after a take-one consumer and isolates an older retained source', async () => {
    const original = service.getCountries();
    const first = firstValueFrom(original.pipe(take(1)));
    http.expectOne('/opal-maintenance-service/countries?active=true').flush(countries);
    expect(await first).toEqual(countries);
    expect(await firstValueFrom(service.getCountries())).toEqual(countries);
    http.expectNone((request) => request.url === '/opal-maintenance-service/countries');

    expect(await firstValueFrom(original)).toEqual(countries);
    http.expectNone((request) => request.url === '/opal-maintenance-service/countries');
  });

  it('isolates a pending Countries source that settles after a refresh', async () => {
    const olderSource = firstValueFrom(service.getCountries());
    const original = http.expectOne('/opal-maintenance-service/countries?active=true');
    const current = firstValueFrom(service.getCountries(true, true));
    http.expectOne('/opal-maintenance-service/countries?active=true').flush(countries);
    expect(await current).toEqual(countries);
    const changed = { ...countries, refData: [{ ...countries.refData[0], country_name: 'Another synthetic country' }] };
    original.flush(changed);
    expect(await olderSource).toEqual(changed);
    expect(await firstValueFrom(service.getCountries())).toEqual(countries);
    http.expectNone((request) => request.url === '/opal-maintenance-service/countries');
  });
  it.each([0, -1, NaN, Number.MAX_SAFE_INTEGER + 1])(
    'refuses an invalid Applicant PATCH locator %s without sending a request',
    (id) => {
      expect(() =>
        service.patchApplicantAccount(
          { ...applicantHeader, applicantAccountId: id },
          { applicantDetails: { name: {} } },
          '"original"',
        ),
      ).toThrow('Invalid Applicant patch context');
      http.expectNone((request) => request.method === 'PATCH');
    },
  );
  it.each(['', '  '])('refuses a blank Applicant governing token %j', (etag) => {
    expect(() => service.patchApplicantAccount(applicantHeader, { applicantDetails: { name: {} } }, etag)).toThrow(
      'Invalid Applicant patch context',
    );
    http.expectNone((request) => request.method === 'PATCH');
  });
});
