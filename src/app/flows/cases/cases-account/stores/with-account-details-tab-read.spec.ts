import { provideHttpClient, HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { signalStore } from '@ngrx/signals';
import { firstValueFrom, of } from 'rxjs';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import type { AccountDetailsRead } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import { createAccountDetailsStore } from './with-account-details-reads';
import { withAccountDetailsTabRead } from './with-account-details-tab-read';

interface Header {
  accountId: number;
  partyId?: number;
}
interface Identity {
  partyId: number;
}
interface Details {
  value: string;
  partyId: number;
}
const header: Header = { accountId: 1, partyId: 2 };
const Parent = createAccountDetailsStore<Header, null>(() => ({
  header: () => of({ body: header, etag: '"v3"' }),
  summary: () => of({ body: null, etag: '"v1"' }),
}));
const Tab = signalStore(
  withAccountDetailsTabRead<Header, Identity, Details>(() => {
    const http = inject(HttpClient);
    return {
      parent: inject(Parent),
      accountId: (value) => value.accountId,
      capture: (value) => (value.partyId ? { partyId: value.partyId } : null),
      matches: (value, expected) => value.partyId === expected.partyId,
      read: (id) => http.get<AccountDetailsRead<Details>>('/test/tab/' + id),
    };
  }),
);
@Component({ template: '', providers: [Parent, Tab, AccountDetailsReadService] })
class Host {
  readonly header = signal(header);
  readonly tab = inject(Tab);
  readonly parent = inject(Parent);
  constructor() {
    this.parent.initialise({ accountId: 1, header: { body: header, etag: '"v1"' } });
    this.tab.connect(this.header);
  }
}

describe('Shared account tab connection', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('connects loading, Refresh, cancellation and resumption to the owning parent', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const { parent, tab } = fixture.componentInstance;
    expect(parent.busy()).toBe(true);
    const initial = http.expectOne('/test/tab/1');
    parent.cancelPendingReads();
    expect(initial.cancelled).toBe(true);
    parent.selectTab(false);
    parent.selectTab(false);
    http.expectOne('/test/tab/1').flush({ body: { value: 'initial', partyId: 2 }, etag: '"v2"' });
    expect(tab.data()?.body.value).toBe('initial');
    expect(parent.warning()).toBe(true);
    parent.refresh(false);
    http.expectOne('/test/tab/1').flush({ body: { value: 'refreshed', partyId: 2 }, etag: '"v3"' });
    expect(tab.data()?.body.value).toBe('refreshed');
    expect(parent.confirmed()).toBe(true);
  });

  it('cancels a pending read and unregisters its loading signal when the component is destroyed', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const { parent, tab } = fixture.componentInstance;
    const pending = http.expectOne('/test/tab/1');
    expect(parent.busy()).toBe(true);
    fixture.destroy();
    expect(pending.cancelled).toBe(true);
    expect(tab.loading()).toBe(false);
    expect(parent.busy()).toBe(false);
  });

  it('keeps component store instances separate and responds to a new Header account without duplicate reads', () => {
    const first = TestBed.createComponent(Host);
    first.detectChanges();
    http.expectOne('/test/tab/1').flush({ body: { value: 'first', partyId: 2 }, etag: '"v1"' });
    const second = TestBed.createComponent(Host);
    second.detectChanges();
    const pending = http.expectOne('/test/tab/1');
    expect(second.componentInstance.tab).not.toBe(first.componentInstance.tab);
    expect(second.componentInstance.tab.data()).toBeNull();
    second.componentInstance.header.set({ accountId: 3, partyId: 4 });
    second.detectChanges();
    expect(pending.cancelled).toBe(true);
    http.expectOne('/test/tab/3').flush({ body: { value: 'second', partyId: 4 }, etag: '"v1"' });
    expect(first.componentInstance.tab.data()?.body.value).toBe('first');
    expect(second.componentInstance.tab.data()?.body.value).toBe('second');
  });

  it('shows a panel contract error without a read when initial identity is missing', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.header.set({ accountId: 1 });
    fixture.detectChanges();
    const { tab, parent } = fixture.componentInstance;
    http.expectNone('/test/tab/1');
    expect(tab.error()?.title).toBeTruthy();
    expect(tab.data()).toBeNull();
    expect(tab.loading()).toBe(false);
    expect(parent.unavailable()).toBe(false);
  });

  it('invalidates retained data without a read when Refresh no longer has party identity', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const { tab, parent } = fixture.componentInstance;
    http.expectOne('/test/tab/1').flush({ body: { value: 'previous', partyId: 2 }, etag: '"v1"' });
    parent.initialise({ accountId: 1, header: { body: { accountId: 1 }, etag: '"v2"' } });
    expect(await firstValueFrom(tab.reload(1))).toBeNull();
    http.expectNone('/test/tab/1');
    expect(tab.data()).toBeNull();
    expect(tab.error()).not.toBeNull();
    expect(tab.accept(header)).toBe(false);
    expect(parent.unavailable()).toBe(false);
  });
  it('retains a failed Change setup instead of restarting a read that would clear its shared banner', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const { parent, tab } = fixture.componentInstance;
    const request = http.expectOne('/test/tab/1');
    parent.cancelPendingReads();
    parent.cancelPendingReads();
    expect(request.cancelled).toBe(true);
    const global = TestBed.inject(GlobalStore);
    const failure = {
      error: true,
      title: 'Setup failed',
      message: 'Try the action again.',
      operationId: 'SYNTHETIC-SETUP',
    };
    global.setBannerError(failure);
    parent.selectTab(false);
    expect(tab.error()?.operationId).toBe('SYNTHETIC-SETUP');
    expect(global.bannerError().error).not.toBe(true);
    http.expectNone('/test/tab/1');
    global.setBannerError({ ...failure, operationId: 'SYNTHETIC-SETUP-AGAIN' });
    parent.selectTab(false);
    expect(tab.error()?.operationId).toBe('SYNTHETIC-SETUP-AGAIN');
    http.expectNone('/test/tab/1');
  });

  it('does not publish a Refresh candidate after the parent loses its Header', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const { tab, parent } = fixture.componentInstance;
    http.expectOne('/test/tab/1').flush({ body: { value: 'previous', partyId: 2 }, etag: '"v1"' });
    const completed = firstValueFrom(tab.reload(1));
    parent.markUnavailable();
    http.expectOne('/test/tab/1').flush({ body: { value: 'unaccepted', partyId: 2 }, etag: '"v3"' });
    expect(await completed).toBe('"v3"');
    expect(parent.unavailable()).toBe(true);
    expect(tab.data()?.body.value).toBe('previous');
    expect(parent.confirmed()).toBe(false);
  });
});
