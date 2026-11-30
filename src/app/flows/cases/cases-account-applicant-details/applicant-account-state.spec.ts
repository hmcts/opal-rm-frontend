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
  const context = { applicantAccountId: header.applicantAccountId, respondentAccountId: header.respondentAccountId };
  const root = `/opal-maintenance-service/applicant-accounts/${context.applicantAccountId}`;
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

  function get(resource: string, respondentId: number | null = context.respondentAccountId) {
    return http.expectOne(
      (request) =>
        request.url === root + '/' + resource &&
        request.params.get('respondentAccountId') === (respondentId === null ? null : String(respondentId)),
    );
  }

  function openStale() {
    store.open(context);
    get('header-summary').flush(header, { headers: { ETag: '"v1"' } });
    get('at-a-glance').flush(summary, { headers: { ETag: '"v2"' } });
    expect(store.warning()).toBe(true);
  }

  it.each([true, false])(
    'retains only the first resolved pair when the other response disagrees (header first: %s)',
    (headerFirst) => {
      store.open({ ...context, respondentAccountId: null });
      const headerRequest = get('header-summary', null);
      const summaryRequest = get('at-a-glance', null);
      if (headerFirst) {
        headerRequest.flush(header, { headers: { ETag: '"v1"' } });
        summaryRequest.flush({ ...summary, respondentAccountId: 900 }, { headers: { ETag: '"v2"' } });
        expect(store.summary().error).not.toBeNull();
      } else {
        summaryRequest.flush(summary, { headers: { ETag: '"v2"' } });
        headerRequest.flush({ ...header, respondentAccountId: 900 }, { headers: { ETag: '"v1"' } });
        expect(store.header().error).not.toBeNull();
      }
      expect(store.context()).toEqual(context);
      expect(store.warning()).toBe(false);
    },
  );

  it('cancels both pending reads on a relationship change', () => {
    store.open(context);
    const originalHeader = get('header-summary');
    const originalSummary = get('at-a-glance');
    store.open({ ...context, respondentAccountId: 900 });
    expect(originalHeader.cancelled).toBe(true);
    expect(originalSummary.cancelled).toBe(true);
    get('header-summary', 900).flush({ ...header, respondentAccountId: 900 });
    get('at-a-glance', 900).flush({ ...summary, respondentAccountId: 900 });
    expect(store.header().data?.body.respondentAccountId).toBe(900);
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
    expect(reload).toHaveBeenCalledWith(context);
    expect(store.confirmed()).toBe(false);
    tabRead.next('"v3"');
    tabRead.complete();
    expect(store.warning()).toBe(false);
    expect(store.confirmed()).toBe(true);
    store.dismissConfirmation();
    store.observeTab(context, '"v3"');
    expect(store.warning()).toBe(false);
  });
});
