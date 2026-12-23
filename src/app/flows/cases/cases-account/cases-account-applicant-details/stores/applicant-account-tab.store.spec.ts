import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { firstValueFrom, of } from 'rxjs';
import { APPLICANT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { APPLICANT_ACCOUNT_DETAILS_MOCK as details } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-details.mock';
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
    const failure = tab.error();
    const completed = firstValueFrom(tab.reload(11749));
    expect(tab.error()).toEqual(failure);
    http.expectOne(root).flush({ ...details, mainEmail: 'updated@example.invalid' }, { headers: { ETag: '"v3"' } });
    expect(await completed).toBe('"v3"');
    expect(tab.data()?.body.mainEmail).toBe('updated@example.invalid');
  });

  it.each(['respondentAccountId', 'applicantAccountPartyId', 'partyId'] as const)(
    're-reads a reused Applicant account when its %s changes',
    (identity) => {
      tab.open(header);
      http.expectOne(root).flush(details);
      const replacement = { ...header, [identity]: header[identity] + 1 };
      tab.enter(replacement);
      tab.open(replacement);
      expect(tab.data()).toBeNull();
      expect(tab.loading()).toBe(true);
      http.expectOne(root).flush({ ...details, [identity]: replacement[identity] });
      expect(tab.data()?.body[identity]).toBe(replacement[identity]);
    },
  );

  it('cancels the old Applicant read before publishing a changed Header', () => {
    tab.open(header);
    const abandoned = http.expectOne(root);
    parent.registerTab({
      canRefresh: () => of(true),
      reload: tab.reload,
      enter: tab.enter,
      accept: tab.accept,
      cancel: tab.cancel,
    });
    const replacement = { ...header, partyId: header.partyId + 1 };
    parent.initialise({ accountId: header.applicantAccountId, header: { body: replacement, etag: '"v2"' } });
    expect(abandoned.cancelled).toBe(true);
    expect(tab.data()).toBeNull();
    expect(parent.header().data?.body).toEqual(replacement);
    tab.open(replacement);
    http.expectOne(root).flush({ ...details, partyId: replacement.partyId });
    expect(tab.data()?.body.partyId).toBe(replacement.partyId);
    expect(tab.error()).toBeNull();
  });

  it('compares retained details with the new Header version when identity is unchanged', () => {
    tab.open(header);
    http.expectOne(root).flush(details, { headers: { ETag: '"v1"' } });
    parent.initialise({ accountId: header.applicantAccountId, header: { body: header, etag: '"v2"' } });
    expect(parent.warning()).toBe(false);
    tab.open(header);
    http.expectNone(root);
    expect(tab.data()?.body).toEqual(details);
    expect(parent.warning()).toBe(true);
  });

  it('does not issue a GET without a Header for the requested account', async () => {
    expect(await firstValueFrom(tab.reload(11750))).toBeNull();
    parent.markUnavailable();
    expect(await firstValueFrom(tab.reload(11749))).toBeNull();
    http.expectNone(root);
  });

  it.each(['applicantAccountPartyId', 'partyId'] as const)(
    'invalidates details when the refreshed Header has a different %s',
    (identity) => {
      expect(tab.accept(header)).toBe(false);
      tab.open(header);
      http.expectOne(root).flush(details);
      expect(tab.accept({ ...header, [identity]: header[identity] + 1 })).toBe(false);
      expect(tab.data()).toBeNull();
      expect(tab.error()?.title).toBeTruthy();
      expect(parent.confirmed()).toBe(false);
    },
  );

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

  const versions = [
    { label: 'matching ETags', headerTag: '"v3"', detailsTag: '"v3"' },
    { label: 'different ETags', headerTag: '"v3"', detailsTag: '"v4"' },
    { label: 'missing Header ETag', headerTag: null, detailsTag: '"v3"' },
    { label: 'missing details ETag', headerTag: '"v3"', detailsTag: null },
    { label: 'both ETags missing', headerTag: null, detailsTag: null },
    { label: 'incomparable Header ETag', headerTag: 'W/"v3"', detailsTag: '"v3"' },
  ];

  for (const identity of ['respondentAccountId', 'applicantAccountPartyId', 'partyId'] as const) {
    for (const version of versions) {
      it.each([true, false])(
        'invalidates a changed ' + identity + ' with ' + version.label + ' (details first: %s)',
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
          const changedHeader = { ...header, [identity]: header[identity] + 1 };
          const headerOptions = version.headerTag === null ? {} : { headers: { ETag: version.headerTag } };
          const detailsOptions = version.detailsTag === null ? {} : { headers: { ETag: version.detailsTag } };
          if (detailsFirst) {
            detailsRead.flush(details, detailsOptions);
            expect(parent.confirmed()).toBe(false);
            headerRead.flush(changedHeader, headerOptions);
          } else {
            headerRead.flush(changedHeader, headerOptions);
            expect(tab.data()).toBeNull();
            expect(tab.error()).not.toBeNull();
            expect(parent.busy()).toBe(true);
            expect(parent.confirmed()).toBe(false);
            detailsRead.flush(details, detailsOptions);
          }
          expect(parent.header().data?.body[identity]).toBe(changedHeader[identity]);
          expect(tab.data()).toBeNull();
          expect(tab.error()).not.toBeNull();
          expect(parent.confirmed()).toBe(false);
          expect(parent.warning()).toBe(true);
          expect(parent.busy()).toBe(false);
        },
      );
    }
  }

  it('invalidates the old cards before publishing a changed Header while Details is pending', () => {
    tab.open(header);
    http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
    const visibleHeaderAtValidation: (number | undefined)[] = [];
    parent.registerTab({
      loading: tab.loading,
      canRefresh: () => of(true),
      reload: (id) => tab.reload(id),
      accept: (value) => {
        const accepted = tab.accept(value);
        visibleHeaderAtValidation.push(parent.header().data?.body.partyId);
        return accepted;
      },
    });
    parent.refresh(false);
    const headerRead = http.expectOne(root + '/header-summary');
    const detailsRead = http.expectOne(root);
    const changedHeader = { ...header, partyId: header.partyId + 1 };
    headerRead.flush(changedHeader);
    expect(visibleHeaderAtValidation).toEqual([header.partyId]);
    expect(parent.header().data?.body).toEqual(changedHeader);
    expect(tab.data()).toBeNull();
    expect(tab.error()).not.toBeNull();
    expect(tab.loading()).toBe(true);
    detailsRead.flush(details, { headers: { ETag: '"v3"' } });
    expect(visibleHeaderAtValidation).toEqual([header.partyId, changedHeader.partyId]);
    expect(tab.data()).toBeNull();
    expect(tab.error()).not.toBeNull();
    expect(parent.warning()).toBe(true);
    expect(parent.confirmed()).toBe(false);
  });

  it.each(versions)('keeps valid details with $label and confirms only matching comparable versions', (version) => {
    tab.open(header);
    http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
    parent.registerTab({
      loading: tab.loading,
      canRefresh: () => of(true),
      reload: (id) => tab.reload(id),
      accept: (value) => tab.accept(value),
    });
    parent.refresh(false);
    http.expectOne(root + '/header-summary').flush(header, {
      headers: version.headerTag === null ? {} : { ETag: version.headerTag },
    });
    const refreshedDetails = { ...details, mainEmail: 'current@example.invalid' };
    http.expectOne(root).flush(refreshedDetails, {
      headers: version.detailsTag === null ? {} : { ETag: version.detailsTag },
    });
    expect(tab.data()?.body).toEqual(refreshedDetails);
    expect(tab.error()).toBeNull();
    expect(parent.confirmed()).toBe(version.label === 'matching ETags');
    expect(parent.warning()).toBe(version.label !== 'matching ETags');
  });

  it('does not validate against retained Header data after the refreshed Header fails', () => {
    tab.open(header);
    http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
    const accept = vi.fn((value: typeof header) => tab.accept(value));
    parent.registerTab({ canRefresh: () => of(true), reload: (id) => tab.reload(id), accept });
    parent.refresh(false);
    http.expectOne(root + '/header-summary').flush({});
    http.expectOne(root).flush(details, { headers: { ETag: '"v3"' } });
    expect(accept).not.toHaveBeenCalled();
    expect(parent.header().error).not.toBeNull();
    expect(tab.data()?.body).toEqual(details);
    expect(parent.warning()).toBe(true);
    expect(parent.confirmed()).toBe(false);
  });

  it('reloads the newly linked association after invalidating details with a missing Header ETag', () => {
    tab.open(header);
    http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
    parent.registerTab({
      canRefresh: () => of(true),
      reload: (id) => tab.reload(id),
      accept: (value) => tab.accept(value),
    });
    const changedHeader = { ...header, respondentAccountId: header.respondentAccountId + 1 };
    parent.refresh(false);
    http.expectOne(root + '/header-summary').flush(changedHeader);
    http.expectOne(root).flush(details, { headers: { ETag: '"v3"' } });
    expect(tab.data()).toBeNull();
    parent.refresh(false);
    http.expectOne(root + '/header-summary').flush(changedHeader, { headers: { ETag: '"v4"' } });
    http.expectOne(root).flush(
      {
        ...details,
        respondentAccountId: changedHeader.respondentAccountId,
        mainEmail: 'new-association@example.invalid',
      },
      { headers: { ETag: '"v4"' } },
    );
    expect(tab.error()).toBeNull();
    expect(tab.data()?.body.mainEmail).toBe('new-association@example.invalid');
    expect(parent.warning()).toBe(false);
    expect(parent.confirmed()).toBe(true);
  });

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
  it('preserves a failed Change setup on a cancelled read and recovers without losing its operation code', async () => {
    tab.open(header);
    const pending = http.expectOne(root);
    tab.cancel();
    expect(pending.cancelled).toBe(true);
    TestBed.inject(GlobalStore).setBannerError({
      error: true,
      title: 'Setup unavailable',
      message: 'Try Change again.',
      operationId: 'APPLICANT-SETUP-PENDING',
    });
    tab.resume();
    expect(tab.error()?.operationId).toBe('APPLICANT-SETUP-PENDING');
    expect(tab.data()).toBeNull();
    expect(tab.loading()).toBe(false);
    http.expectNone(root);
    const completed = firstValueFrom(tab.reload(header.applicantAccountId));
    http.expectOne(root).flush(details, { headers: { ETag: '"v3"' } });
    expect(await completed).toBe('"v3"');
    expect(tab.error()).toBeNull();
    expect(tab.data()?.body).toEqual(details);
  });

  it.each([true, false])(
    'accepts a matching new Applicant association within one Refresh (Details first: %s)',
    (detailsFirst) => {
      tab.open(header);
      http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
      parent.registerTab({ loading: tab.loading, canRefresh: () => of(true), reload: tab.reload, accept: tab.accept });
      const replacement = {
        ...header,
        respondentAccountId: header.respondentAccountId + 1,
        applicantAccountPartyId: header.applicantAccountPartyId + 1,
        partyId: header.partyId + 1,
      };
      const replacementDetails = {
        ...details,
        respondentAccountId: replacement.respondentAccountId,
        applicantAccountPartyId: replacement.applicantAccountPartyId,
        partyId: replacement.partyId,
        mainEmail: 'replacement@example.invalid',
      };
      parent.refresh(false);
      const headerRead = http.expectOne(root + '/header-summary');
      const detailRead = http.expectOne(root);
      if (detailsFirst) {
        detailRead.flush(replacementDetails, { headers: { ETag: '"v3"' } });
        expect(tab.data()?.body).toEqual(details);
        headerRead.flush(replacement, { headers: { ETag: '"v3"' } });
      } else {
        headerRead.flush(replacement, { headers: { ETag: '"v3"' } });
        expect(tab.data()).toBeNull();
        detailRead.flush(replacementDetails, { headers: { ETag: '"v3"' } });
      }
      expect(tab.data()?.body).toEqual(replacementDetails);
      expect(tab.error()).toBeNull();
      expect(parent.confirmed()).toBe(true);
      expect(parent.warning()).toBe(false);
    },
  );
});
