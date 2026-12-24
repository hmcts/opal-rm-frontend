import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { firstValueFrom, of } from 'rxjs';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as details } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { MinorCreditorAccountDetailsStore } from './minor-creditor-account-details.store';
import { MinorCreditorAccountTabStore } from './minor-creditor-account-tab.store';

const root = '/opal-maintenance-service/minor-creditor-accounts/11751';
describe('Minor Creditor tab reads and retained identity', () => {
  let tab: InstanceType<typeof MinorCreditorAccountTabStore>;
  let parent: InstanceType<typeof MinorCreditorAccountDetailsStore>;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AccountDetailsReadService,
        MinorCreditorAccountDetailsStore,
        MinorCreditorAccountTabStore,
      ],
    });
    tab = TestBed.inject(MinorCreditorAccountTabStore);
    parent = TestBed.inject(MinorCreditorAccountDetailsStore);
    http = TestBed.inject(HttpTestingController);
    parent.initialise({ accountId: header.creditorAccountId, header: { body: header, etag: '"v1"' } });
  });
  afterEach(() => http.verify());
  function register() {
    parent.registerTab({
      loading: tab.loading,
      enter: tab.enter,
      canRefresh: () => of(true),
      reload: (id) => tab.reload(id),
      accept: (value) => tab.accept(value),
      cancel: () => tab.cancel(),
      resume: () => tab.resume(),
    });
  }

  it('loads one path-only read and compares its token with the parent', () => {
    tab.open(header);
    tab.open(header);
    const request = http.expectOne(root);
    expect(request.request.params.keys()).toEqual([]);
    expect(tab.loading()).toBe(true);
    request.flush(details, { headers: { ETag: '"v2"' } });
    expect(tab.data()?.body).toEqual(details);
    expect(tab.accept(header)).toBe(true);
    expect(parent.warning()).toBe(true);
  });
  it.each([null, undefined])('keeps a legacy Header with party %s usable and rejects only the new panel', (partyId) => {
    const legacy = { ...header, partyId };
    parent.initialise({ accountId: header.creditorAccountId, header: { body: legacy, etag: '"v1"' } });
    tab.open(legacy);
    http.expectNone(root);
    expect(tab.data()).toBeNull();
    expect(tab.error()).not.toBeNull();
    expect(parent.header().data?.body).toEqual(legacy);
    expect(parent.unavailable()).toBe(false);
  });
  it('recovers a missing-party panel once a fresh valid Header is available', async () => {
    tab.enter({ ...header, partyId: null });
    tab.open({ ...header, partyId: null });
    expect(tab.error()).not.toBeNull();
    const result = firstValueFrom(tab.reload(header.creditorAccountId));
    http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
    expect(await result).toBe('"v2"');
    expect(tab.error()).toBeNull();
    expect(tab.data()?.body).toEqual(details);
  });
  it.each(['creditorAccountId', 'partyId'] as const)('rejects a response with the wrong %s', (key) => {
    tab.open(header);
    http.expectOne(root).flush({ ...details, [key]: details[key] + 1 });
    expect(tab.data()).toBeNull();
    expect(tab.error()).not.toBeNull();
    expect(parent.unavailable()).toBe(false);
  });
  it('replaces payout and banking only after a successful consistent Refresh', () => {
    tab.open(header);
    http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
    register();
    parent.refresh(false);
    expect(parent.busy()).toBe(true);
    parent.refresh(false);
    http.expectOne(root + '/header-summary').flush({ ...header, awaitingPayout: 125.5 }, { headers: { ETag: '"v3"' } });
    const refreshed = {
      ...details,
      bank: { type: 'Non-UK bank account', details: { iban: 'UPDATED-SYNTHETIC-IBAN' } },
    };
    http.expectOne(root).flush(refreshed, { headers: { ETag: '"v3"' } });
    expect(parent.header().data?.body.awaitingPayout).toBe(125.5);
    expect(tab.data()?.body.bank).toEqual(refreshed.bank);
    expect(parent.confirmed()).toBe(true);
    expect(parent.warning()).toBe(false);
  });
  it('does not let an obsolete account read overwrite the destination or report terminal unavailability', () => {
    tab.open(header);
    const old = http.expectOne(root);
    tab.open({ ...header, creditorAccountId: 11752 });
    expect(old.cancelled).toBe(true);
    expect(tab.data()).toBeNull();
    http.expectOne(root.replace('11751', '11752')).flush({ ...details, creditorAccountId: 11752 });
    expect(tab.data()?.body.creditorAccountId).toBe(11752);
    expect(parent.unavailable()).toBe(false);
  });
  it('resumes a cancelled initial read only once and keeps a cancelled Refresh recoverable', () => {
    tab.open(header);
    const pending = http.expectOne(root);
    tab.cancel();
    expect(pending.cancelled).toBe(true);
    tab.resume();
    tab.resume();
    http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
    tab.reload(header.creditorAccountId).subscribe();
    const refreshed = http.expectOne(root);
    tab.cancel();
    tab.resume();
    expect(refreshed.cancelled).toBe(true);
    expect(tab.data()?.body).toEqual(details);
    expect(tab.loading()).toBe(false);
    http.expectNone(root);
  });
  it('clears sensitive cards and marks the account unavailable after a terminal read', () => {
    tab.open(header);
    http.expectOne(root).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(tab.data()).toBeNull();
    expect(parent.unavailable()).toBe(true);
    expect(parent.header().data).toBeNull();
  });
  it('recovers a failed details read through the existing Refresh', async () => {
    tab.open(header);
    http.expectOne(root).flush({}, { status: 503, statusText: 'Unavailable' });
    expect(tab.error()).not.toBeNull();
    const result = firstValueFrom(tab.reload(header.creditorAccountId));
    http.expectOne(root).flush(details);
    expect(await result).toBeNull();
    expect(tab.data()?.body).toEqual(details);
    expect(tab.error()).toBeNull();
  });

  for (const changedParty of [117511, null, undefined]) {
    for (const version of ['"v3"', '"different"', null]) {
      it.each([true, false])(
        'invalidates party ' +
          String(changedParty) +
          ' before Header publication with ETag ' +
          String(version) +
          ' (Details first: %s)',
        (detailsFirst) => {
          tab.open(header);
          http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
          register();
          parent.refresh(false);
          const headerRead = http.expectOne(root + '/header-summary');
          const detailRead = http.expectOne(root);
          const nextHeader = { ...header, partyId: changedParty };
          const options = version === null ? {} : { headers: { ETag: version } };
          if (detailsFirst) {
            detailRead.flush(details, { headers: { ETag: '"v3"' } });
            headerRead.flush(nextHeader, options);
          } else {
            headerRead.flush(nextHeader, options);
            expect(parent.header().data?.body.partyId).toBe(changedParty);
            expect(tab.data()).toBeNull();
            expect(tab.error()).not.toBeNull();
            expect(parent.busy()).toBe(true);
            detailRead.flush(details, { headers: { ETag: '"v3"' } });
          }
          expect(tab.data()).toBeNull();
          expect(tab.error()).not.toBeNull();
          expect(parent.warning()).toBe(true);
          expect(parent.confirmed()).toBe(false);
          expect(parent.busy()).toBe(false);
        },
      );
    }
  }
  it('invalidates a different party on same-account route entry and reads the replacement identity', () => {
    tab.open(header);
    http.expectOne(root).flush(details, { headers: { ETag: '"v1"' } });
    const next = { ...header, partyId: details.partyId + 1 };
    register();
    parent.initialise({ accountId: header.creditorAccountId, header: { body: next, etag: '"v2"' } });
    tab.open(next);
    const pending = http.match(root);
    expect(tab.data()).toBeNull();
    expect(pending).toHaveLength(1);
    pending[0].flush({ ...details, partyId: next.partyId, bank: { type: 'None or not applicable' } });
    expect(tab.data()?.body.partyId).toBe(next.partyId);
  });

  it('restarts a cancelled same-party read after the same account route is resolved again', () => {
    register();
    tab.open(header);
    const abandoned = http.expectOne(root);
    parent.cancelPendingReads();
    parent.initialise({ accountId: header.creditorAccountId, header: { body: header, etag: '"v2"' } });
    expect(abandoned.cancelled).toBe(true);
    tab.open(header);
    expect(tab.loading()).toBe(true);
    http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
    expect(tab.data()?.body).toEqual(details);
    expect(parent.busy()).toBe(false);
    expect(parent.warning()).toBe(false);
  });

  it('removes the old card when the same account loses Header party identity', () => {
    tab.open(header);
    http.expectOne(root).flush(details);
    tab.enter({ ...header, partyId: null });
    tab.open({ ...header, partyId: null });
    expect(tab.data()).toBeNull();
    expect(tab.error()).not.toBeNull();
    http.expectNone(root);
  });

  it('retains the original failed read when a recovery Refresh is cancelled and navigation is rejected', () => {
    tab.open(header);
    http.expectOne(root).flush({});
    const failure = tab.error();
    register();
    parent.observeTab(header.creditorAccountId, '"v2"');
    parent.refresh(false);
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v3"' } });
    const pending = http.expectOne(root);
    parent.cancelPendingReads();
    parent.selectTab(false);
    expect(pending.cancelled).toBe(true);
    expect(tab.loading()).toBe(false);
    expect(tab.data()).toBeNull();
    expect(tab.error()).toEqual(failure);
    expect(parent.warning()).toBe(true);
    parent.refresh(false);
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v4"' } });
    http.expectOne(root).flush(details, { headers: { ETag: '"v4"' } });
    expect(tab.error()).toBeNull();
    expect(tab.data()?.body).toEqual(details);
    expect(parent.confirmed()).toBe(true);
  });

  it.each(['failed', 'unversioned'])('clears the previous overview confirmation when Creditor is %s', (outcome) => {
    parent.observeTab(header.creditorAccountId, '"v2"');
    parent.refresh(true);
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v3"' } });
    http.expectOne(root + '/at-a-glance').flush(summary, { headers: { ETag: '"v3"' } });
    expect(parent.confirmed()).toBe(true);
    tab.open(header);
    const confirmedDuringRead = parent.confirmed();
    http.expectOne(root).flush(outcome === 'failed' ? { ...details, partyId: details.partyId + 1 } : details);
    expect(confirmedDuringRead).toBe(false);
    expect(parent.confirmed()).toBe(false);
  });

  it.each([true, false])(
    'preserves the failed Details operation code after changed-party Refresh (Details first: %s)',
    (detailsFirst) => {
      tab.open(header);
      http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
      register();
      parent.refresh(false);
      const head = http.expectOne(root + '/header-summary');
      const full = http.expectOne(root);
      const fail = () => {
        TestBed.inject(GlobalStore).setBannerError({
          error: true,
          title: 'Details unavailable',
          message: 'Try again.',
          operationId: 'SYNTHETIC-DETAILS-FAILED',
        });
        full.flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
      };
      if (detailsFirst) {
        fail();
        head.flush({ ...header, partyId: details.partyId + 1 }, { headers: { ETag: '"v3"' } });
      } else {
        head.flush({ ...header, partyId: details.partyId + 1 }, { headers: { ETag: '"v3"' } });
        fail();
      }
      expect(tab.data()).toBeNull();
      expect(tab.error()?.operationId).toBe('SYNTHETIC-DETAILS-FAILED');
      expect(parent.confirmed()).toBe(false);
      expect(parent.warning()).toBe(true);
    },
  );

  for (const version of ['"v3"', '"different"', null]) {
    it.each([true, false])(
      'accepts a matching replacement party with details ETag ' + String(version) + ' (Details first: %s)',
      (detailsFirst) => {
        tab.open(header);
        http.expectOne(root).flush(details, { headers: { ETag: '"v2"' } });
        register();
        const replacement = { ...header, partyId: details.partyId + 1, name: { surname: 'Replacement' } };
        const replacementDetails = {
          ...details,
          partyId: replacement.partyId,
          name: replacement.name,
          bank: { type: 'None or not applicable' as const },
        };
        parent.refresh(false);
        const headerRead = http.expectOne(root + '/header-summary');
        const detailsRead = http.expectOne(root);
        if (detailsFirst) {
          detailsRead.flush(replacementDetails, { headers: version === null ? {} : { ETag: version } });
          expect(tab.data()?.body).not.toEqual(replacementDetails);
          expect(parent.header().data?.body).toEqual(header);
          headerRead.flush(replacement, { headers: { ETag: '"v3"' } });
        } else {
          headerRead.flush(replacement, { headers: { ETag: '"v3"' } });
          expect(tab.data()).toBeNull();
          detailsRead.flush(replacementDetails, { headers: version === null ? {} : { ETag: version } });
        }
        expect(tab.data()?.body).toEqual(replacementDetails);
        expect(tab.error()).toBeNull();
        expect(parent.confirmed()).toBe(version === '"v3"');
        expect(parent.warning()).toBe(version !== '"v3"');
      },
    );
  }
});
