import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { RespondentAccountReadService } from '../cases-account-respondent-details/services/respondent-account-read.service';
import {
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  APPLICANT_ACCOUNT_HEADER_MOCK as header,
} from '../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { ApplicantAccountState } from './applicant-account-state';

describe('Applicant account reads and freshness', () => {
  const accountId = header.applicantAccountId;
  const root = `/opal-maintenance-service/applicant-accounts/${accountId}`;
  let store: ApplicantAccountState;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ApplicantAccountState, RespondentAccountReadService],
    });
    store = TestBed.inject(ApplicantAccountState);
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
