import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createEnvironmentInjector, EnvironmentInjector, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { Observable, Subject, take } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CURRENT_AUTHORITIES_MOCK } from './mocks/opal-maintenance-current-authorities.mock';
import { OpalMaintenanceService } from './opal-maintenance.service';

const prefix = '/opal-maintenance-service/';
const applications = 'maintenance-applications?application_group=Create%20Casefile';
const detail = { result_id: 'MAT', result_title: 'Maintenance', result_parameters: null };
const creditor = CURRENT_AUTHORITIES_MOCK.refData[0];
const filters = { order_term: true, active: true } as const;
const lookups: {
  path: string;
  read: (client: OpalMaintenanceService, refresh?: boolean) => Observable<unknown>;
  body: object;
}[] = [
  {
    path: 'countries?active=true',
    read: (client, refresh) => client.getCountries(true, refresh),
    body: { refData: [{ country_id: 826 }, { country_id: 1 }] },
  },
  {
    path: 'major-creditors?business_unit_id=44&active=true',
    read: (client, refresh) => client.getMajorCreditors({ business_unit_id: 44, active: true }, refresh),
    body: { refData: [null, 0, creditor] },
  },
  {
    path: applications + '&active=true',
    read: (client, refresh) => client.getMaintenanceApplications(true, refresh),
    body: { refData: [{ application_id: 2 }, { application_id: 1 }] },
  },
  {
    path: 'results?order_term=true&active=true',
    read: (client, refresh) => client.getResults(filters, refresh),
    body: { refData: [detail] },
  },
  { path: 'results/MAT', read: (client, refresh) => client.getResult('MAT', refresh), body: detail },
];

describe('Maintenance reference data', () => {
  let client: OpalMaintenanceService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([httpErrorInterceptor, httpRetryInterceptor])),
        provideHttpClientTesting(),
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
      ],
    });
    client = TestBed.inject(OpalMaintenanceService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  describe.each(lookups)('$path', ({ path, read, body }) => {
    const url = prefix + path;
    const expectRead = () => {
      const pending = http.expectOne(url);
      expect(pending.request.method).toBe('GET');
      return pending;
    };
    const replay = (source: Observable<unknown>, value: object) => {
      const next = vi.fn();
      source.subscribe(next);
      expect(next).toHaveBeenCalledExactlyOnceWith(value);
      http.expectNone(url);
    };

    it('shares a lazy request, retains its identity and replays after a sole take(1)', () => {
      const handle = read(client);
      expect(read(client)).toBe(handle);
      http.expectNone(url);
      handle.pipe(take(1)).subscribe();
      expectRead().flush(body);
      expect(read(client)).toBe(handle);
      replay(handle, body);
      const refresh = read(client, true);
      expect(refresh).not.toBe(handle);
      expect(read(client)).toBe(refresh);
      const next = vi.fn();
      handle.subscribe(next);
      read(client).subscribe(next);
      refresh.subscribe(next);
      const replacement = { ...body, count: 2, result_title: 'Replacement' };
      expectRead().flush(replacement);
      expect(next.mock.calls).toEqual([[replacement], [replacement], [replacement]]);
      replay(handle, replacement);
      replay(read(client), replacement);
    });

    it.each(['success', 'error'])('protects the newest of two refreshes from stale %s in either order', (outcome) => {
      for (const olderFirst of [true, false]) {
        const first = read(client, true);
        const error = vi.fn();
        const next = vi.fn();
        first.subscribe({ next, error });
        const older = expectRead();
        const second = read(client, true);
        expect(read(client)).toBe(second);
        second.subscribe();
        const newer = expectRead();
        const finish = () =>
          outcome === 'success' ? older.flush(body) : older.flush(null, { status: 503, statusText: 'Unavailable' });
        if (olderFirst) finish();
        const replacement = { ...body, count: 3, result_title: 'Current' };
        newer.flush(replacement);
        if (!olderFirst) finish();
        if (outcome === 'success') expect(next).toHaveBeenCalledExactlyOnceWith(body);
        else expect(error).toHaveBeenCalledOnce();
        expect(read(client)).toBe(second);
        replay(first, replacement);
        replay(read(client), replacement);
      }
    });

    it('cancels only after both owners leave and routes a retained handle to a fresh entry', () => {
      const source = read(client);
      const first = source.subscribe();
      const second = read(client).subscribe();
      const request = expectRead();
      first.unsubscribe();
      expect(request.cancelled).toBe(false);
      second.unsubscribe();
      expect(request.cancelled).toBe(true);
      source.subscribe();
      expect(read(client)).not.toBe(source);
      expectRead().flush(body);
      replay(source, body);
    });

    it.each(['error', '204', '409', 'invalid'])(
      'evicts a failed refresh before its %s notification and keeps the reentrant retry',
      (reason) => {
        const first = read(client);
        first.subscribe();
        expectRead().flush(body);
        const refresh = read(client, true);
        const retry = vi.fn(() => first.subscribe());
        refresh.subscribe({
          next: retry,
          error: retry,
          complete: () => {
            if (reason === '409') retry();
          },
        });
        const failed = expectRead();
        if (reason === 'error') failed.flush(null, { status: 503, statusText: 'Unavailable' });
        if (reason === '204') failed.flush(null, { status: 204, statusText: 'No Content' });
        if (reason === '409') failed.flush({ status: 409, retriable: true }, { status: 409, statusText: 'Conflict' });
        if (reason === 'invalid') failed.flush({});
        expect(retry).toHaveBeenCalledOnce();
        const current = read(client);
        expect(current).not.toBe(first);
        expect(current).not.toBe(refresh);
        expectRead().flush(body);
        replay(refresh, body);
        replay(current, body);
      },
    );

    it('forwards unusable bodies unchanged without retaining them', () => {
      const invalid: (object | null)[] = [null, {}, { refData: 'invalid' }, { refData: [] }, { result_id: 'OTHER' }];
      if (path.startsWith('results?'))
        invalid.push(
          { refData: [null, {}] },
          { refData: [{ ...detail, result_id: '  ' }] },
          { refData: [{ ...detail, result_title: '  ' }] },
          { refData: [detail, { result_id: '', result_title: '' }] },
        );
      if (path.startsWith('major-creditors'))
        invalid.push({ refData: [null, 0, { ...creditor, business_unit_id: 9 }] });
      for (const value of invalid) {
        const source = read(client);
        const next = vi.fn();
        source.subscribe(next);
        expectRead().flush(value);
        expect(next).toHaveBeenCalledExactlyOnceWith(value);
        expect(read(client)).not.toBe(source);
      }
    });

    it('does not publish an empty completion or let its finaliser delete the next handle', () => {
      const source = new Subject<unknown>();
      vi.spyOn(TestBed.inject(HttpClient), 'get').mockReturnValueOnce(source);
      const original = read(client);
      original.subscribe({ complete: () => original.subscribe() });
      source.complete();
      expect(read(client)).not.toBe(original);
      expectRead().flush(body);
      replay(original, body);
    });

    it.each(['clearAllCaches', 'clearReferenceDataCaches'] as const)(
      'detaches pending and settled handles on %s',
      (clear) => {
        const settled = read(client);
        settled.subscribe();
        expectRead().flush(body);
        client[clear]();
        settled.subscribe();
        const older = expectRead();
        const pending = read(client);
        client[clear]();
        pending.subscribe();
        const current = read(client);
        expect(current).not.toBe(pending);
        const replacement = { ...body, count: 2, result_title: 'New' };
        expectRead().flush(replacement);
        older.flush(body);
        replay(settled, replacement);
        replay(pending, replacement);
        replay(current, replacement);
      },
    );

    it.each(['success', 'error'])(
      'completes detached handles without replay or requests after destruction and late %s',
      (outcome) => {
        const settled = read(client);
        settled.subscribe();
        expectRead().flush(body);
        const pending = read(client, true);
        const next = vi.fn();
        const error = vi.fn();
        pending.subscribe({ next, error });
        const late = expectRead();
        const clear = vi.spyOn(client, 'clearAllCaches');
        client.ngOnDestroy();
        expect(clear).toHaveBeenCalledOnce();
        if (outcome === 'success') {
          late.flush(body);
          expect(next).toHaveBeenCalledExactlyOnceWith(body);
        } else {
          late.flush(null, { status: 503, statusText: 'Unavailable' });
          expect(error).toHaveBeenCalledOnce();
        }
        for (const handle of [settled, pending]) {
          const complete = vi.fn();
          handle.subscribe({ next: () => expect.fail('unexpected replay'), complete });
          expect(complete).toHaveBeenCalledOnce();
          http.expectNone(url);
        }
      },
    );
  });

  it.each(['browser', 'server'])('isolates all keys across two live %s application injectors and reset', (platform) => {
    const createRoot = () =>
      createEnvironmentInjector(
        [
          { provide: PLATFORM_ID, useValue: platform },
          GlobalStore,
          OpalMaintenanceService,
          provideHttpClient(),
          provideHttpClientTesting(),
        ],
        TestBed.inject(EnvironmentInjector),
      );
    const roots = [createRoot(), createRoot()];
    try {
      const [first, second] = roots.map((root) => root.get(OpalMaintenanceService));
      for (const { path, read, body } of lookups) {
        const a = read(first);
        const b = read(second);
        expect(a).not.toBe(b);
        a.subscribe();
        b.subscribe();
        for (const root of roots)
          root
            .get(HttpTestingController)
            .expectOne(prefix + path)
            .flush(body);
        first.clearAllCaches();
        expect(read(first)).not.toBe(a);
        expect(read(second)).toBe(b);
        read(second).subscribe();
        read(first).subscribe();
        roots[0]
          .get(HttpTestingController)
          .expectOne(prefix + path)
          .flush(body);
        for (const root of roots) root.get(HttpTestingController).verify();
      }
    } finally {
      roots.forEach((root) => root.destroy());
    }
  });

  it('distinguishes inactive and historical filters from the two active defaults', () => {
    expect(client.getCountries()).toBe(client.getCountries(undefined));
    expect(client.getCountries()).toBe(client.getCountries(true));
    expect(client.getMaintenanceApplications()).toBe(client.getMaintenanceApplications(undefined));
    expect(client.getMaintenanceApplications()).toBe(client.getMaintenanceApplications(true));
    for (const active of [true, false, null]) {
      client.getCountries(active).subscribe();
      client.getMaintenanceApplications(active).subscribe();
      http.expectOne(prefix + 'countries' + (active === null ? '' : '?active=' + active)).flush({ refData: [{}] });
      http.expectOne(prefix + applications + (active === null ? '' : '&active=' + active)).flush({ refData: [{}] });
    }
  });

  it('captures every creditor filter tuple independently of property order and later mutation', () => {
    for (const unit of [44, 78])
      for (const authority of [undefined, true, false])
        for (const active of [undefined, true, false]) {
          const params = { business_unit_id: unit, central_authority: authority, active };
          const handle = client.getMajorCreditors(params);
          params.business_unit_id = 99;
          const same = client.getMajorCreditors({ active, central_authority: authority, business_unit_id: unit });
          expect(same).toBe(handle);
          if (authority === undefined && active === undefined)
            expect(client.getMajorCreditors({ business_unit_id: unit })).toBe(handle);
          handle.subscribe();
          const url =
            prefix +
            'major-creditors?business_unit_id=' +
            unit +
            (authority === undefined ? '' : '&central_authority=' + authority) +
            (active === undefined ? '' : '&active=' + active);
          http.expectOne(url).flush({
            refData: [
              { ...creditor, business_unit_id: unit, central_authority: authority ?? true, active: active ?? true },
            ],
          });
          expect(client.getMajorCreditors({ ...params, business_unit_id: unit })).toBe(handle);
        }
  });

  it('rejects unusable creditor IDs and non-matching flags while retaining an entire mixed list', () => {
    const read = () => client.getMajorCreditors({ business_unit_id: 44, central_authority: true, active: true });
    const url = prefix + 'major-creditors?business_unit_id=44&central_authority=true&active=true';
    const invalid = [
      null,
      0,
      { ...creditor, major_creditor_id: 0 },
      { ...creditor, major_creditor_id: 1.5 },
      { ...creditor, active: false },
      { ...creditor, central_authority: false },
    ];
    const original = read();
    original.subscribe();
    http.expectOne(url).flush({ refData: invalid });
    expect(read()).not.toBe(original);
    const mixed = { refData: [...invalid, creditor] };
    read().subscribe();
    http.expectOne(url).flush(mixed);
    const next = vi.fn();
    read().subscribe(next);
    expect(next).toHaveBeenCalledExactlyOnceWith(mixed);
  });

  it('encodes exact raw IDs once and evicts only the rejected handle even for equal responses', () => {
    const ids = ['A/B', 'A%2FB', 'a/b', ' A/B '];
    expect(new Set(ids.map((id) => client.getResult(id))).size).toBe(ids.length);
    for (const id of ids) {
      const url = prefix + 'results/' + encodeURIComponent(id);
      const value = { ...detail, result_id: id };
      const first = client.getResult(id);
      first.subscribe();
      http.expectOne(url).flush(value);
      const next = client.getResult(id, true);
      next.subscribe();
      http.expectOne(url).flush(value);
      client.evictResultIfCurrent(id, first);
      expect(client.getResult(id)).toBe(next);
      client.evictResultIfCurrent(id, next);
      next.subscribe();
      expect(client.getResult(id)).not.toBe(next);
      http.expectOne(url).flush(value);
    }
  });

  it('clears synchronously only when authenticated active identity changes, including loss and return in one tick', () => {
    const store = TestBed.inject(GlobalStore);
    const user = { ...OPAL_USER_STATE_MOCK, user_id: 1, status: 'active' as const };
    const clear = vi.spyOn(client, 'clearAllCaches');
    const before = client.getResult('MAT');
    store.setUserState(user);
    expect(clear).not.toHaveBeenCalled();
    store.setAuthenticated(true);
    const first = client.getResult('MAT');
    expect(first).not.toBe(before);
    store.setFeatureFlags({});
    store.setUserState({ ...user, business_unit_users: [] });
    expect(client.getResult('MAT')).toBe(first);
    expect(clear).toHaveBeenCalledTimes(1);
    store.setAuthenticated(false);
    store.setAuthenticated(true);
    expect(clear).toHaveBeenCalledTimes(3);
    expect(client.getResult('MAT')).not.toBe(first);
    store.setUserState({ ...user, user_id: 2 });
    expect(clear).toHaveBeenCalledTimes(4);
    store.setUserState({ ...user, status: null });
    expect(clear).toHaveBeenCalledTimes(5);
    store.setUserState(user);
    const missingId = { ...user };
    Reflect.deleteProperty(missingId, 'user_id');
    store.setUserState(missingId);
    expect(clear).toHaveBeenCalledTimes(7);
  });

  it('delivers a pending response only to its original session subscribers after a user change', () => {
    const store = TestBed.inject(GlobalStore);
    const user = { ...OPAL_USER_STATE_MOCK, user_id: 1, status: 'active' as const };
    store.setAuthenticated(true);
    store.setUserState(user);
    const original = client.getResult('MAT');
    const first = vi.fn();
    original.subscribe(first);
    const old = http.expectOne(prefix + 'results/MAT');
    store.setUserState({ ...user, user_id: 2 });
    const second = vi.fn();
    original.subscribe(second);
    const fresh = http.expectOne(prefix + 'results/MAT');
    old.flush(detail);
    expect(first).toHaveBeenCalledExactlyOnceWith(detail);
    expect(second).not.toHaveBeenCalled();
    const replacement = { ...detail, result_title: 'Updated' };
    fresh.flush(replacement);
    expect(second).toHaveBeenCalledExactlyOnceWith(replacement);
    const third = vi.fn();
    client.getResult('MAT').subscribe(third);
    expect(third).toHaveBeenCalledExactlyOnceWith(replacement);
  });

  it('does not share draft, count or account reads even for simultaneous identical subscriptions', () => {
    const scope = { business_unit_id: 44, casefile_status: 'REJECTED', submitted_by: 'BUU-SYNTHETIC' } as const;
    for (const source of [
      client.getDraftCasefiles(scope),
      client.getDraftCasefileCount(scope),
      client.getDraftCasefile(17),
      client.getApplicantAccountHeaderSummary(1),
    ] as Observable<unknown>[]) {
      const subscriptions = [source.subscribe(), source.subscribe()];
      const requests = http.match((request) => request.method === 'GET');
      expect(requests).toHaveLength(2);
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      expect(requests.every((request) => request.cancelled)).toBe(true);
    }
  });
});
