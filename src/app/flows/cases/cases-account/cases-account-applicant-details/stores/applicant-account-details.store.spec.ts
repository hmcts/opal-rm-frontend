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

  function openStale() {
    store.open(accountId);
    get('header-summary').flush(header, { headers: { ETag: '"v1"' } });
    get('at-a-glance').flush(summary, { headers: { ETag: '"v2"' } });
    expect(store.warning()).toBe(true);
  }

  it('rejects a response for another Applicant without dropping the valid read', () => {
    store.open(accountId);
    get('header-summary').flush(header);
    get('at-a-glance').flush({ ...summary, applicantAccountId: accountId + 1 });
    expect(store.header().data?.body).toEqual(header);
    expect(store.summary().error).not.toBeNull();
  });

  it('retries only the failed read and ignores another retry while it is pending', () => {
    store.open(accountId);
    get('header-summary').flush(header, { headers: { ETag: '"v1"' } });
    get('at-a-glance').flush({});
    store.retry('summary');
    const retry = get('at-a-glance');
    store.retry('summary');
    retry.flush(summary, { headers: { ETag: '"v1"' } });
    expect(store.header().data?.body).toEqual(header);
    expect(store.summary().data?.body).toEqual(summary);
    expect(store.summary().error).toBeNull();
  });

  it('ignores a duplicate open and restores the header without rereading the summary', () => {
    store.open(accountId);
    store.open(accountId);
    get('header-summary').flush(null);
    get('at-a-glance').flush(summary, { headers: { ETag: '"v1"' } });
    store.retry('header');
    get('header-summary').flush(header, { headers: { ETag: '"v1"' } });
    expect(store.header().data?.body).toEqual(header);
    expect(store.summary().data?.body).toEqual(summary);
  });

  it('keeps the current tab registration when a previous tab unregisters', () => {
    const read = { canRefresh: () => of(false), reload: () => of(null) };
    const unregisterPrevious = store.registerTab(read);
    const unregisterCurrent = store.registerTab({ ...read });
    unregisterPrevious();
    expect(store.canRefreshTab()).toBe(true);
    unregisterCurrent();
    expect(store.canRefreshTab()).toBe(false);
  });

  it('ignores a different account version and refresh requests with no warning or while reads are pending', () => {
    store.refresh(true);
    store.open(accountId);
    get('header-summary').flush(header, { headers: { ETag: '"v1"' } });
    get('at-a-glance').flush(summary, { headers: { ETag: '"v1"' } });
    store.observeTab(accountId + 1, '"other"');
    expect(store.warning()).toBe(false);
    store.refresh(true);
    store.observeTab(accountId, '"v2"');
    store.refresh(false);
    store.refresh(true);
    store.refresh(true);
    get('header-summary').flush(header, { headers: { ETag: '"v2"' } });
    get('at-a-glance').flush(summary, { headers: { ETag: '"v2"' } });
    expect(store.confirmed()).toBe(true);
  });

  it('cancels the sibling read and disables retry after a terminal failure', () => {
    store.open(accountId);
    const pendingSummary = get('at-a-glance');
    get('header-summary').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(pendingSummary.cancelled).toBe(true);
    expect(store.unavailable()).toBe(true);
    expect(store.busy()).toBe(false);
    expect(store.header().data).toBeNull();
    store.retry('header');
    store.retry('summary');
  });

  it('cancels both pending reads on an Applicant account change', () => {
    store.open(accountId);
    const originalHeader = get('header-summary');
    const originalSummary = get('at-a-glance');
    const nextAccountId = accountId + 1;
    const nextRoot = '/opal-maintenance-service/applicant-accounts/' + nextAccountId;
    store.open(nextAccountId);
    expect(originalHeader.cancelled).toBe(true);
    expect(originalSummary.cancelled).toBe(true);
    http.expectOne(nextRoot + '/header-summary').flush({ ...header, applicantAccountId: nextAccountId });
    http.expectOne(nextRoot + '/at-a-glance').flush({ ...summary, applicantAccountId: nextAccountId });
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
    expect(store.canRefreshTab()).toBe(false);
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
