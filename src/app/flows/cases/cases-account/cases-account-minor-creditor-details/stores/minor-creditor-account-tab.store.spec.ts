import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as details } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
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
});
