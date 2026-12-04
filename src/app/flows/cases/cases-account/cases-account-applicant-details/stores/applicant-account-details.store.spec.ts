import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import {
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  APPLICANT_ACCOUNT_HEADER_MOCK as header,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { ApplicantAccountDetailsStore } from './applicant-account-details.store';

describe('Applicant account reads and freshness', () => {
  const accountId = header.applicantAccountId;
  const root = `/opal-maintenance-service/applicant-accounts/${accountId}`;
  let store: InstanceType<typeof ApplicantAccountDetailsStore>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ApplicantAccountDetailsStore,
        AccountDetailsReadService,
      ],
    });
    store = TestBed.inject(ApplicantAccountDetailsStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function get(resource: string) {
    return http.expectOne(root + '/' + resource);
  }

  function resolvedAccount(id = accountId, summaryTag = '"v1"') {
    return {
      accountId: id,
      header: { body: { ...header, applicantAccountId: id }, etag: '"v1"' },
      summary: { status: 'success', value: { body: { ...summary, applicantAccountId: id }, etag: summaryTag } },
    } as const;
  }

  const failed = { status: 'failed', error: { title: 'Error', message: 'Try again', operationId: null } } as const;

  function openStale() {
    store.initialise(resolvedAccount(accountId, '"v2"'));
    expect(store.warning()).toBe(true);
  }

  it('reads only At a glance on tab re-entry after a failed Summary', () => {
    store.initialise({ ...resolvedAccount(), summary: failed });
    store.selectTab(false);
    store.selectTab(true);
    const reentry = get('at-a-glance');
    store.selectTab(true);
    reentry.flush(summary, { headers: { ETag: '"v1"' } });
    expect(store.header().data?.body).toEqual(header);
    expect(store.summary().data?.body).toEqual(summary);
    expect(store.summary().error).toBeNull();
  });

  it('restores the failed Header without rereading the resolved summary', () => {
    store.initialise(resolvedAccount());
    store.observeTab(accountId, '"v2"');
    store.refresh(false);
    get('header-summary').flush({});
    store.refresh(false);
    get('header-summary').flush(header, { headers: { ETag: '"v1"' } });
    expect(store.header().data?.body).toEqual(header);
    expect(store.summary().data?.body).toEqual(summary);
  });

  it('clears the original error when Retry returns a terminal denial', () => {
    store.initialise({ ...resolvedAccount(), header: failed });
    store.retry('header');
    get('header-summary').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });

    expect(store.unavailable()).toBe(true);
    expect(store.busy()).toBe(false);
    expect(store.header().error).toBeNull();
    store.retry('header');
    http.expectNone(root + '/header-summary');
  });

  it('keeps the current tab registration when a previous tab unregisters', () => {
    const read = { canRefresh: () => of(false), reload: () => of(null) };
    const unregisterPrevious = store.registerTab(read);
    const unregisterCurrent = store.registerTab({ ...read });
    unregisterPrevious();
    openStale();
    store.refresh(false);
    http.expectNone(root + '/header-summary');
    unregisterCurrent();
    store.refresh(false);
    get('header-summary').flush(header);
    expect(store.warning()).toBe(true);
  });

  it('ignores a different account version and refresh requests with no warning or while reads are pending', () => {
    store.refresh(true);
    store.initialise(resolvedAccount());
    store.observeTab(accountId + 1, '"other"');
    expect(store.warning()).toBe(false);
    store.refresh(true);
    store.observeTab(accountId, '"v2"');
    store.refresh(true);
    store.refresh(true);
    get('header-summary').flush(header, { headers: { ETag: '"v2"' } });
    get('at-a-glance').flush(summary, { headers: { ETag: '"v2"' } });
    expect(store.confirmed()).toBe(true);
  });

  it('cancels the sibling refresh and prevents tab reads after a terminal failure', () => {
    openStale();
    store.refresh(true);
    const pendingSummary = get('at-a-glance');
    get('header-summary').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(pendingSummary.cancelled).toBe(true);
    expect(store.unavailable()).toBe(true);
    expect(store.busy()).toBe(false);
    expect(store.header().data).toBeNull();
    store.selectTab(true);
  });

  it('cancels pending refreshes when a new Applicant is resolved', () => {
    openStale();
    store.refresh(true);
    const originalHeader = get('header-summary');
    const originalSummary = get('at-a-glance');
    const nextAccountId = accountId + 1;
    store.initialise(resolvedAccount(nextAccountId));
    expect(originalHeader.cancelled).toBe(true);
    expect(originalSummary.cancelled).toBe(true);
    expect(store.header().data?.body.applicantAccountId).toBe(nextAccountId);
    expect(store.warning()).toBe(false);
  });

  it('retains the warning if either refreshed token is missing', () => {
    openStale();
    store.refresh(true);
    get('at-a-glance').flush(summary);
    get('header-summary').flush(header, { headers: { ETag: '"v3"' } });
    expect(store.warning()).toBe(true);
    expect(store.confirmed()).toBe(false);
  });

  it('preserves the warning and makes no reads when the active editor declines refresh', () => {
    openStale();
    const reload = vi.fn();
    store.registerTab({ canRefresh: () => of(false), reload });
    store.refresh(false);
    expect(reload).not.toHaveBeenCalled();
    expect(store.warning()).toBe(true);
    expect(store.busy()).toBe(false);
  });

  it('clears the busy state and keeps the warning when the tab cannot reload', () => {
    openStale();
    const unregister = store.registerTab({
      canRefresh: () => of(true),
      reload: () => throwError(() => new Error('Tab read failed')),
    });
    store.refresh(false);
    expect(get('header-summary').cancelled).toBe(true);
    expect(store.busy()).toBe(false);
    expect(store.warning()).toBe(true);
    unregister();
  });

  it('compares the active tab read with the refreshed Header and awaits both', () => {
    openStale();
    const tabRead = new Subject<string>();
    const reload = vi.fn(() => tabRead);
    store.registerTab({ canRefresh: () => of(true), reload });
    store.refresh(false);
    get('header-summary').flush(header, { headers: { ETag: '"v3"' } });
    expect(reload).toHaveBeenCalledWith(accountId);
    expect(store.confirmed()).toBe(false);
    tabRead.next('"v3"');
    tabRead.complete();
    expect(store.warning()).toBe(false);
    expect(store.confirmed()).toBe(true);
    store.dismissConfirmation();
    store.observeTab(accountId, '"v3"');
    expect(store.warning()).toBe(false);
  });
});
