import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { APPLICANT_ACCOUNT_HEADER_MOCK as header } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { APPLICANT_ACCOUNT_DETAILS_MOCK as details } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-details.mock';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { ApplicantAccountDetailsStore } from './applicant-account-details.store';
import { ApplicantAccountTabStore } from './applicant-account-tab.store';

describe('Applicant full-details tab reads', () => {
  const root = '/opal-maintenance-service/applicant-accounts/11749';
  let tab: InstanceType<typeof ApplicantAccountTabStore>;
  let parent: InstanceType<typeof ApplicantAccountDetailsStore>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AccountDetailsReadService,
        ApplicantAccountDetailsStore,
        ApplicantAccountTabStore,
      ],
    });
    tab = TestBed.inject(ApplicantAccountTabStore);
    parent = TestBed.inject(ApplicantAccountDetailsStore);
    http = TestBed.inject(HttpTestingController);
    parent.initialise({ accountId: header.applicantAccountId, header: { body: header, etag: '"v1"' } });
  });
  afterEach(() => http.verify());

  it('opens once, records freshness in the parent, and only sends the path account ID', () => {
    tab.open(header);
    expect(tab.loading()).toBe(true);
    tab.open(header);
    const request = http.expectOne(root);
    expect(request.request.params.keys()).toEqual([]);
    expect(request.request.transferCache).toBe(false);
    expect(request.request.cache).toBe('no-store');
    request.flush(details, { headers: { ETag: '"v2"' } });
    expect(tab.data()?.body).toEqual(details);
    expect(tab.error()).toBeNull();
    expect(tab.loading()).toBe(false);
    expect(parent.warning()).toBe(true);
    expect(tab.accept(header)).toBe(true);
  });

  it('cancels superseded account requests and clears the old details before the next read', () => {
    tab.open(header);
    const old = http.expectOne(root);
    const next = { ...header, applicantAccountId: 11750 };
    tab.open(next);
    expect(old.cancelled).toBe(true);
    expect(tab.data()).toBeNull();
    http.expectOne(root.replace('11749', '11750')).flush({ ...details, applicantAccountId: 11750 });
    expect(tab.data()?.body.applicantAccountId).toBe(11750);
  });

  it('retains a meaningful error and recovers on Refresh without a separate Retry action', async () => {
    tab.open(header);
    http.expectOne(root).flush({}, { status: 503, statusText: 'Service Unavailable' });
    expect(tab.error()?.message).toBeTruthy();
    expect(tab.data()).toBeNull();
    const completed = firstValueFrom(tab.reload(11749));
    expect(tab.error()).toBeNull();
    http.expectOne(root).flush({ ...details, mainEmail: 'updated@example.invalid' }, { headers: { ETag: '"v3"' } });
    expect(await completed).toBe('"v3"');
    expect(tab.data()?.body.mainEmail).toBe('updated@example.invalid');
  });

  it('does not issue a GET without a Header for the requested account', async () => {
    expect(await firstValueFrom(tab.reload(11750))).toBeNull();
    parent.markUnavailable();
    expect(await firstValueFrom(tab.reload(11749))).toBeNull();
    http.expectNone(root);
  });

  it('invalidates details when the refreshed Header no longer identifies the captured association', () => {
    expect(tab.accept(header)).toBe(false);
    tab.open(header);
    http.expectOne(root).flush(details);
    expect(tab.accept({ ...header, applicantAccountPartyId: 21750 })).toBe(false);
    expect(tab.data()).toBeNull();
    expect(tab.error()?.title).toBeTruthy();
    expect(parent.confirmed()).toBe(false);
  });

  it('marks the page unavailable after a terminal denied read and removes retained data', () => {
    tab.open(header);
    http.expectOne(root).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(tab.data()).toBeNull();
    expect(parent.unavailable()).toBe(true);
    expect(parent.header().data).toBeNull();
    expect(tab.loading()).toBe(false);
  });

  it('resumes an initial read once after navigation is rejected', () => {
    tab.open(header);
    const pending = http.expectOne(root);
    tab.cancel();
    expect(pending.cancelled).toBe(true);
    expect(tab.loading()).toBe(false);
    tab.resume();
    const resumed = http.expectOne(root);
    tab.resume();
    resumed.flush(details);
    expect(tab.data()?.body).toEqual(details);
  });

  it('keeps the existing cards recoverable after a cancelled Refresh without starting an initial read', () => {
    tab.open(header);
    http.expectOne(root).flush(details);
    tab.reload(11749).subscribe();
    const pending = http.expectOne(root);
    tab.cancel();
    expect(pending.cancelled).toBe(true);
    tab.resume();
    http.expectNone(root);
    expect(tab.loading()).toBe(false);
    expect(tab.data()?.body).toEqual(details);
    tab.cancel();
    tab.resume();
    http.expectNone(root);
  });

  it.each([true, false])(
    'checks identity only after both Refresh responses settle (details first: %s)',
    (detailsFirst) => {
      tab.open(header);
      http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
      parent.registerTab({
        loading: tab.loading,
        canRefresh: () => of(true),
        reload: (id) => tab.reload(id),
        accept: (value) => tab.accept(value),
      });
      parent.refresh(false);
      const headerRead = http.expectOne(root + '/header-summary');
      const detailsRead = http.expectOne(root);
      const changedHeader = { ...header, respondentAccountId: 11750 };
      if (detailsFirst) {
        detailsRead.flush(details, { headers: { ETag: '"v3"' } });
        expect(parent.confirmed()).toBe(false);
        headerRead.flush(changedHeader, { headers: { ETag: '"v3"' } });
      } else {
        headerRead.flush(changedHeader, { headers: { ETag: '"v3"' } });
        expect(parent.confirmed()).toBe(false);
        detailsRead.flush(details, { headers: { ETag: '"v3"' } });
      }
      expect(tab.data()).toBeNull();
      expect(tab.error()).not.toBeNull();
      expect(parent.confirmed()).toBe(false);
      expect(parent.warning()).toBe(true);
    },
  );

  it.each(['Header', 'details'])(
    'retains the warning and the %s error, then recovers through the same Refresh',
    (failure) => {
      tab.open(header);
      http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
      parent.registerTab({
        loading: tab.loading,
        canRefresh: () => of(true),
        reload: (id) => tab.reload(id),
        accept: (value) => tab.accept(value),
      });
      parent.refresh(false);
      const headerRead = http.expectOne(root + '/header-summary');
      const detailsRead = http.expectOne(root);
      if (failure === 'Header') {
        headerRead.flush({});
        detailsRead.flush(details, { headers: { ETag: '"v3"' } });
        expect(parent.header().error).not.toBeNull();
      } else {
        detailsRead.flush({});
        headerRead.flush(header, { headers: { ETag: '"v3"' } });
        expect(tab.error()).not.toBeNull();
      }
      expect(parent.warning()).toBe(true);
      expect(parent.confirmed()).toBe(false);
      expect(parent.busy()).toBe(false);
      parent.refresh(false);
      http
        .expectOne(root + '/header-summary')
        .flush({ ...header, awaitingPayout: 125.5 }, { headers: { ETag: '"v4"' } });
      http.expectOne(root).flush({ ...details, mainEmail: 'recovered@example.invalid' }, { headers: { ETag: '"v4"' } });
      expect(parent.confirmed()).toBe(true);
      expect(parent.header().data?.body.awaitingPayout).toBe(125.5);
      expect(tab.data()?.body.mainEmail).toBe('recovered@example.invalid');
      expect(parent.header().error).toBeNull();
      expect(tab.error()).toBeNull();
    },
  );

  it('includes the tab loading signal in parent busy state and forwards navigation cancellation and resumption', () => {
    const loading = signal(true);
    const cancel = vi.fn();
    const resume = vi.fn();
    parent.registerTab({ loading, canRefresh: () => of(true), reload: () => of('"v1"'), cancel, resume });
    expect(parent.busy()).toBe(true);
    loading.set(false);
    expect(parent.busy()).toBe(false);
    parent.cancelPendingReads();
    parent.selectTab(false);
    expect(cancel).toHaveBeenCalledOnce();
    expect(resume).toHaveBeenCalledOnce();
  });
});
