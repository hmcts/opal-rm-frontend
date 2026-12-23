import { APPLICANT_ACCOUNT_DETAILS_MOCK as applicantDetails } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-details.mock';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as minorDetails } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { RESPONDENT_AUTHORITY_MOCKS as authorities } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { Location } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { CasesAccountNoteAddComponent } from '../components/cases-account-note-add/cases-account-note-add.component';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { GuardsCheckStart, NavigationStart, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { LaunchDarklyService } from '@hmcts/opal-frontend-common/services/launch-darkly-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '@app/app.config';
import {
  APPLICANT_ACCOUNT_HEADER_MOCK as applicant,
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as applicantSummary,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import {
  MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as minor,
  MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as minorSummary,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import {
  RESPONDENT_ACCOUNT_HEADER_MOCK as respondent,
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as respondentSummary,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { AccountNoteAddStore } from '../stores/account-note-add.store';

const accounts = [
  {
    role: 'respondent',
    id: 11748,
    tab: 'authority',
    header: respondent,
    tabData: authorities.populated,
    summary: respondentSummary,
  },
  {
    role: 'applicant',
    id: 11749,
    tab: 'applicant',
    header: applicant,
    tabData: applicantDetails,
    summary: applicantSummary,
  },
  { role: 'minor-creditor', id: 11751, tab: 'creditor', header: minor, tabData: minorDetails, summary: minorSummary },
] as const;
const notes = '/opal-maintenance-service/notes';
const tag = { headers: { ETag: '"7"' } };
const updated = { headers: { ETag: '"8"' } };
const conflict = { status: 409, statusText: 'Conflict' };
const conflictProblem = {
  status: 409,
  retriable: true,
  title: 'Account changed',
  detail: 'Review the updated account and save your note again.',
  operation_id: 'WRITE-1',
};
const failed = { status: 503, statusText: 'Unavailable' };
const body = { operation_id: 'READ-2', retriable: true, title: 'Read failed', detail: 'Try again' };
const text = '   Test-only\n <&>  ';
const message = 'Account note added.';
type Account = (typeof accounts)[number];

async function setup(
  account: Account = accounts[0],
  options: {
    view?: boolean;
    grant?: number;
    authenticated?: boolean;
    active?: boolean;
    flag?: boolean | 'unresolved';
  } = {},
) {
  const user = structuredClone(OPAL_USER_STATE_MOCK);
  user.status = options.active === false ? 'created' : 'active';
  const logException = vi.fn(),
    logPageView = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      appConfig.providers[0],
      appConfig.providers[2],
      provideLocationMocks(),
      { provide: AppInsightsService, useValue: { logException, logPageView } },
      { provide: AuthService, useValue: { checkAuthenticated: () => of(options.authenticated !== false) } },
      { provide: OpalUserService, useValue: { getLoggedInUserState: () => of(user), clearUserStateCache: vi.fn() } },
      {
        provide: LaunchDarklyService,
        useValue: { initializeLaunchDarklyFlags: () => Promise.resolve(), initializeLaunchDarklyClient: vi.fn() },
      },
      provideHttpClientTesting(),
    ],
  });
  const global = TestBed.inject(GlobalStore);
  global.setAuthenticated(options.authenticated !== false);
  global.setFeatureFlags(
    options.flag === 'unresolved' ? {} : { 'release-1c-rm-account-details': options.flag !== false },
  );
  function grant(unit: number, view = true) {
    const next = structuredClone(user);
    next.business_unit_users = [
      {
        ...user.business_unit_users[0],
        business_unit_id: unit || 44,
        permissions: [
          ...(view ? [{ permission_id: 6, permission_name: 'View' }] : []),
          ...(unit
            ? [{ permission_id: 32, permission_name: 'Notes' }]
            : [{ permission_id: 7, permission_name: 'Maintenance' }]),
        ],
      },
    ];
    global.setUserState(next);
  }
  grant(options.grant ?? 44, options.view);
  const harness = await RouterTestingHarness.create();
  const http = TestBed.inject(HttpTestingController);
  const router = TestBed.inject(Router);
  const starts: string[] = [];
  router.events.subscribe((event) => {
    if (event instanceof NavigationStart) starts.push(event.url);
  });
  const root = '/cases/account/' + account.role + '/' + account.id;
  const details = root + '/details',
    edit = root + '/note/add',
    denied = edit + '/permission-denied';
  const resource = '/opal-maintenance-service/' + account.role + '-accounts/' + account.id;
  const header = () => vi.waitFor(() => http.expectOne(resource + '/header-summary'));
  const summary = () => vi.waitFor(() => http.expectOne(resource + '/at-a-glance'));
  const draw = () => {
    harness.detectChanges();
    TestBed.tick();
  };
  const page = () => harness.routeNativeElement!;
  const settled = async (path: string) => {
    await vi.waitFor(() => expect(router.url).toBe(path));
    draw();
  };
  const confirm = vi.spyOn(globalThis, 'confirm').mockReturnValue(false);
  return {
    http,
    router,
    starts,
    resource,
    global,
    header,
    summary,
    account,
    harness,
    draw,
    logException,
    logPageView,
    edit,
    denied,
    details,
    grant,
    page,
    settled,
    confirm,
  };
}
async function open(account: Account = accounts[0]) {
  const s = await setup(account);
  const entering = s.router.navigateByUrl(s.edit, { info: { returnTab: account.tab } });
  const entry = await s.header();
  expect(s.harness.routeNativeElement).toBeNull();
  entry.flush(account.header, tag);
  await entering;
  s.draw();
  const field = s.page().querySelector('textarea')!;
  expect(field.value).toBe('');
  const store = s.harness
    .routeDebugElement!.query(By.directive(CasesAccountNoteAddComponent))
    .injector.get(AccountNoteAddStore);
  const post = async (value = text) => {
    field.focus();
    field.value = value;
    field.dispatchEvent(new Event('input'));
    s.draw();
    expect(store.dirty()).toBe(true);
    s.page().querySelector<HTMLButtonElement>('#save-note')!.click();
    s.draw();
    return vi.waitFor(() => s.http.expectOne({ method: 'POST', url: notes }));
  };
  return { ...s, post, field, store };
}
function accept(request: TestRequest) {
  const note = JSON.parse(request.request.body).note;
  request.flush(
    { ...note, note_id: '123', posted_by: 'TEST', posted_by_name: 'Synthetic', posted_date: '2026-12-21T00:00:00Z' },
    { status: 201, statusText: 'Created' },
  );
}
afterEach(() => {
  TestBed.inject(HttpTestingController).verify();
  vi.restoreAllMocks();
});

describe('Account notes through production routing and HTTP', () => {
  it('honours a pending departure after acceptance without resurrecting the receipt in another role', async () => {
    const s = await open(accounts[1]);
    const write = await s.post();
    const target = '/cases/account/minor-creditor/11749/details';
    const next = s.router.navigateByUrl(target);
    await vi.waitFor(() => expect(s.starts).toEqual([s.edit, target]));
    s.draw();
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
    expect(s.store.pending()).toBe(true);
    expect(s.confirm).not.toHaveBeenCalled();
    accept(write);
    s.draw();
    const root = '/opal-maintenance-service/minor-creditor-accounts/11749/';
    (await vi.waitFor(() => s.http.expectOne(root + 'header-summary'))).flush(
      { ...minor, creditorAccountId: 11749 },
      updated,
    );
    (await vi.waitFor(() => s.http.expectOne(root + 'at-a-glance'))).flush(
      { ...minorSummary, creditorAccountId: 11749 },
      updated,
    );
    await next;
    await s.settled(target);
    expect(s.starts).toEqual([s.edit, target]);
    expect(s.confirm).not.toHaveBeenCalled();
    expect(s.page().textContent).not.toContain(message);
    const returning = s.router.navigateByUrl(s.details);
    (await s.header()).flush(applicant, updated);
    (await s.summary()).flush(applicantSummary, updated);
    await returning;
    await s.settled(s.details);
    expect(s.page().textContent).not.toContain(message);
  });
  it('prevents a late read from reopening a draft after confirmed departure during recovery', async () => {
    const s = await open();
    (await s.post()).flush(conflictProblem, conflict);
    const read = await s.header();
    s.confirm.mockReturnValue(true);
    await s.router.navigateByUrl(s.denied);
    await s.settled(s.denied);
    expect(read.cancelled).toBe(true);
    expect(s.confirm).toHaveBeenCalledOnce();
    expect(s.page().querySelector('textarea')).toBeNull();
  });
  it('follows terminal read denial even after a successful save', async () => {
    const s = await open();
    accept(await s.post());
    (await s.header()).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    await s.settled('/error/permission-denied');
    expect(s.confirm).not.toHaveBeenCalled();
    expect(s.page().textContent).not.toContain(message);
  });
  it('starts sibling conflict navigation before error delivery and checks the destination later', async () => {
    const s = await setup();
    const order: string[] = [];
    s.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) order.push('start');
      if (event instanceof GuardsCheckStart) order.push('guard');
    });
    const path = '/opal-maintenance-service/respondent-accounts/11748';
    TestBed.inject(HttpClient)
      .patch(path, null)
      .subscribe({ error: () => order.push('error') });
    s.http.expectOne(path).flush({ retriable: false }, conflict);
    await s.settled('/error/concurrency-failure');
    expect(order).toEqual(['start', 'error', 'guard']);
    expect(s.page().querySelector('h1')).not.toBeNull();
    expect(s.logException).toHaveBeenCalledOnce();
  });
  it('lets Common UI display the problem detail and complete a recoverable 409 without a response', async () => {
    const s = await setup();
    const complete = vi.fn(),
      next = vi.fn();
    TestBed.inject(HttpClient).post(notes, null).subscribe({ next, complete });
    s.http.expectOne(notes).flush(conflictProblem, conflict);
    expect(complete).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();
    expect(s.global.bannerError()).toMatchObject({
      error: true,
      title: conflictProblem.title,
      message: conflictProblem.detail,
      operationId: 'WRITE-1',
    });
    expect(s.starts).toEqual([]);
  });
  it('keeps the shared conflict details and draft while refreshing the account before a deliberate second save', async () => {
    const s = await open();
    const write = await s.post();
    expect(write.request.headers.has('Content-Digest')).toBe(true);
    s.grant(93);
    write.flush(conflictProblem, conflict);
    s.draw();
    const recovery = await s.header();
    expect(s.store.pending()).toBe(false);
    expect(s.page().querySelector('output')?.textContent).toContain('Refreshing account details');
    expect(s.page().querySelector('form')?.hasAttribute('inert')).toBe(true);
    expect(s.store.dirty()).toBe(true);
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
    expect(s.store.phase()).toBe('editing');
    expect(s.global.bannerError().error).toBeFalsy();
    expect(s.logException).not.toHaveBeenCalled();
    expect(s.starts).toEqual([s.edit]);
    expect(s.confirm).not.toHaveBeenCalled();
    recovery.flush({ ...respondent, accountNumber: 'UPDATED', businessUnitId: 93 }, updated);
    s.draw();
    expect(s.page().querySelector('textarea')).toBe(s.field);
    expect(s.field.value).toBe(text);
    expect(s.page().textContent).toContain('UPDATED');
    const alert = s.page().querySelector('#account-note-error')!;
    expect(alert.textContent).toContain(conflictProblem.title);
    expect(alert.textContent).toContain(conflictProblem.detail);
    expect(alert.textContent).toContain('WRITE-1');
    expect(document.activeElement).toBe(alert);
    expect(s.page().textContent).not.toContain(message);
    s.http.expectNone(notes);
    const second = await s.post();
    expect(second.request.headers.get('If-Match')).toBe('"8"');
    expect(second.request.headers.get('Business-Unit-Id')).toBe('93');
    const nextProblem = { ...conflictProblem, detail: 'Review the account again.', operation_id: null };
    second.flush(nextProblem, conflict);
    (await s.header()).flush({ ...respondent, businessUnitId: 93 }, updated);
    s.draw();
    expect(s.page().textContent).toContain(nextProblem.detail);
    expect(s.page().textContent).not.toContain(conflictProblem.detail);
    expect(s.page().textContent).not.toContain('WRITE-1');
    expect(s.starts).toEqual([s.edit]);
    expect(s.logException).not.toHaveBeenCalled();
  });
  it('uses the old ETag after a lost response and only Refresh can recover a failed read', async () => {
    const s = await open();
    const first = await s.post();
    expect(first.request.headers.get('If-Match')).toBe('"7"');
    first.error(new ProgressEvent('timeout'));
    s.draw();
    expect(s.store.dirty()).toBe(true);
    expect(s.field.value).toBe(text);
    expect(s.store.error()?.title).toBe('There was a problem');
    s.http.verify();
    const second = await s.post();
    expect(second.request.headers.get('If-Match')).toBe('"7"');
    second.flush(conflictProblem, conflict);
    (await s.header()).flush(body, conflict);
    s.draw();
    expect(s.page().textContent).toContain('READ-2');
    expect(s.page().textContent).not.toContain('WRITE-1');
    s.page().querySelector<HTMLButtonElement>('#save-note')!.click();
    expect(document.activeElement?.id).toBe('account-note-freshness-warning');
    s.http.verify();
    const refresh = s.page().querySelector<HTMLAnchorElement>('#account-note-refresh')!;
    refresh.click();
    refresh.click();
    (await s.header()).flush(respondent, updated);
    s.draw();
    expect(s.field.value).toBe(text);
    expect(s.page().textContent).toContain('WRITE-1');
    expect(s.page().textContent).toContain(conflictProblem.detail);
    expect(s.page().querySelector('#account-note-refresh')).toBeNull();
    expect(s.store.dirty()).toBe(true);
    expect(s.starts).toEqual([s.edit]);
  });
  it('leaves a terminal note conflict to the shared concurrency page', async () => {
    const s = await open();
    (await s.post()).flush({ ...conflictProblem, retriable: false }, conflict);
    await s.settled('/error/concurrency-failure');
    expect(s.starts).toEqual([s.edit, '/error/concurrency-failure']);
    expect(s.page().querySelector('textarea')).toBeNull();
    expect(s.confirm).not.toHaveBeenCalled();
    s.http.verify();
  });
  it.each([400, 403, 413, 500])('lets the shared terminal %i redirect finish once', async (status) => {
    const s = await open();
    (await s.post()).flush({ retriable: false, operation_id: 'TEST' }, { status, statusText: 'Rejected' });
    const target = status === 403 ? '/error/permission-denied' : '/error/internal-server';
    await s.settled(target);
    expect(s.starts).toEqual([s.edit, target]);
    expect(s.page().querySelector('textarea')).toBeNull();
    expect(s.confirm).not.toHaveBeenCalled();
    expect(JSON.stringify(s.logException.mock.calls)).not.toContain('Test-only');
  });
  it.each(['denial', 'terminal'])('closes without a prompt on recovery %s', async (reason) => {
    const s = await open();
    (await s.post()).flush(conflictProblem, conflict);
    const read = await s.header();
    if (reason === 'terminal') read.flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    else read.flush({ ...respondent, businessUnitId: 93 }, updated);
    const target = reason === 'terminal' ? '/error/permission-denied' : s.denied;
    await s.settled(target);
    expect(s.starts).toEqual([s.edit, target]);
    expect(s.page().querySelector('h1')?.textContent).toContain('You do not have permission');
    expect(s.confirm).not.toHaveBeenCalled();
    if (reason === 'denial') expect(s.page().querySelector('a')?.getAttribute('href')).toBe(s.details + '#authority');
  });
});

describe.each(accounts)('$role note journey', (account) => {
  it.each([
    [{ authenticated: false }, '/sign-in'],
    [{ active: false }, '/account-created'],
  ] as const)('checks user status %j before requesting account data', async (options, path) => {
    const s = await setup(account, options);
    await s.router.navigateByUrl(s.edit);
    expect(s.router.url).toBe(path);
    expect(s.page().querySelector('textarea')).toBeNull();
  });
  it('clears the receipt on leaving At a glance and does not resurrect it on Back', async () => {
    const s = await open(account);
    s.router.setUpLocationChangeListener();
    accept(await s.post());
    (await s.header()).flush(account.header, updated);
    (await s.summary()).flush(account.summary, updated);
    await s.settled(s.details);
    expect(s.page().textContent).toContain(message);
    await s.router.navigateByUrl(s.details + '#' + account.tab);
    s.draw();
    const url = s.resource + (account.role === 'respondent' ? '/authority' : '');
    (await vi.waitFor(() => s.http.expectOne(url))).flush(account.tabData, updated);
    s.draw();
    expect(s.page().textContent).not.toContain(message);
    TestBed.inject(Location).back();
    await s.settled(s.details);
    for (const read of s.http.match(s.resource + '/at-a-glance')) read.flush(account.summary, updated);
    s.draw();
    expect(s.page().textContent).not.toContain(message);
  });
  it.each([
    ['disabled', { flag: false }],
    ['unresolved', { flag: 'unresolved' }],
    ['no view', { view: false }],
  ] as const)('blocks %s entry without reading', async (_, options) => {
    const s = await setup(account, options);
    await s.router.navigateByUrl(s.edit);
    expect(s.router.url).toBe('view' in options ? '/error/permission-denied' : '/access-denied');
    expect(s.page().querySelector('textarea')).toBeNull();
  });
  it('checks the notes grant after a direct read with maintenance only', async () => {
    const s = await setup(account, { grant: 0 });
    const navigation = s.router.navigateByUrl(s.edit);
    (await s.header()).flush(account.header, tag);
    await navigation;
    await s.settled('/error/permission-denied');
    expect(s.page().querySelector('h1')?.textContent).toContain('You do not have permission');
  });
  it('preserves the validated tab across a late redirect and real history traversal', async () => {
    const s = await setup(account);
    const location = TestBed.inject(Location);
    s.router.setUpLocationChangeListener();
    const direct = s.harness.navigateByUrl(s.details);
    (await s.header()).flush(account.header, tag);
    (await s.summary()).flush(account.summary, tag);
    await direct;
    const origin = { returnTab: account.tab };
    const selection = s.router.navigateByUrl(s.edit, { info: origin, state: origin });
    (await s.header()).flush({ ...account.header, businessUnitId: 93 }, tag);
    await selection;
    await s.settled(s.denied);
    const back = () => s.page().querySelector('a')!.getAttribute('href');
    expect(back()).toBe(s.details + '#' + account.tab);
    expect(document.activeElement).toBe(s.page().querySelector('h1'));
    location.back();
    (await s.header()).flush(account.header, tag);
    (await s.summary()).flush(account.summary, tag);
    await s.settled(s.details);
    location.forward();
    await s.settled(s.denied);
    expect(back()).toBe(s.details + '#' + account.tab);
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
  });
  it.each([' ', text])('returns once to the same refreshed account and reopens cleanly %#', async (value) => {
    const s = await open(account);
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
    const write = await s.post(value);
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
    expect(JSON.parse(write.request.body)).toStrictEqual({
      note: {
        record_type: account.role.replace('-', ' ') + ' account',
        record_id: String(account.id),
        note_type: 'NT',
        note_text: value,
      },
    });
    expect(write.request.headers.get('Business-Unit-Id')).toBe('44');
    expect(write.request.headers.get('If-Match')).toBe('"7"');
    accept(write);
    const header = await s.header();
    s.draw();
    expect(s.page().querySelector('textarea')).toBeNull();
    expect(s.page().querySelector('#account-editor-return')).not.toBeNull();
    expect(s.page().textContent).toContain(message);
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
    expect(s.store.dirty()).toBe(false);
    header.flush({ ...account.header, accountNumber: 'UPDATED' }, updated);
    const summary = await s.summary();
    summary.flush(account.summary, updated);
    await s.settled(s.details);
    const page = s.page();
    expect(s.confirm).not.toHaveBeenCalled();
    expect(s.starts).toEqual([s.edit, s.details]);
    expect(page.textContent).toContain('UPDATED');
    expect(page.textContent).not.toContain('Test-only');
    const id = '#' + account.role + '-saved-freshness-confirmation';
    expect(page.querySelectorAll(id)).toHaveLength(1);
    expect(page.querySelector(id)?.textContent).toContain(message);
    expect(document.activeElement?.id).toBe(account.role + '-account-heading');
    page.querySelector<HTMLButtonElement>(id + ' button')!.click();
    s.draw();
    expect(page.querySelector(id)).toBeNull();
    page.querySelector<HTMLAnchorElement>('#' + account.role + '-account-add-note')!.click();
    (await s.header()).flush(account.header, updated);
    await s.settled(s.edit);
    expect(s.page().querySelector('textarea')?.value).toBe('');
    s.page().querySelector<HTMLAnchorElement>('#cancel-note')!.click();
    (await s.header()).flush(account.header, updated);
    (await s.summary()).flush(account.summary, updated);
    await s.settled(s.details);
    expect(s.page().textContent).not.toContain(message);
  });
  it('retries only return reads after a failed Header and keeps a separate summary failure', async () => {
    const s = await open(account);
    accept(await s.post());
    (await s.header()).flush(body, failed);
    (await s.header()).flush(body, failed);
    await vi.waitFor(() => expect(s.router.currentNavigation()).toBeNull());
    s.draw();
    expect(s.router.url).toBe(s.edit);
    expect(s.page().textContent).toContain(message);
    expect(s.page().querySelector('textarea')).toBeNull();
    expect(s.global.bannerError().operationId).toBe('READ-2');
    const link = s.page().querySelector<HTMLAnchorElement>('#account-editor-return')!;
    await s.harness.fixture.whenStable();
    s.draw();
    expect(document.activeElement).toBe(link);
    link.click();
    (await s.header()).flush(account.header, updated);
    (await s.summary()).flush(body, conflict);
    await s.settled(s.details);
    expect(s.page().textContent).toContain(message);
    expect(s.page().textContent).toContain('READ-2');
    expect(s.confirm).not.toHaveBeenCalled();
  });
  if (account.role !== 'respondent') {
    it('keeps the note receipt if a delayed Refresh event reaches an already current creditor page', async () => {
      const s = await open(account);
      accept(await s.post());
      (await s.header()).flush(account.header, updated);
      (await s.summary()).flush(account.summary, updated);
      await s.settled(s.details);
      expect(s.page().querySelector('#' + account.role + '-account-refresh')).toBeNull();
      const freshness = s.harness.routeDebugElement!.query(By.css('app-account-details-freshness'));
      freshness.triggerEventHandler('refresh');
      s.draw();
      expect(s.page().textContent).toContain(message);
      s.http.verify();
    });
  }
  it('removes the receipt on an accepted Refresh and keeps freshness independent', async () => {
    const s = await open(account);
    accept(await s.post());
    (await s.header()).flush(account.header, updated);
    (await s.summary()).flush(account.summary, tag);
    await s.settled(s.details);
    expect(s.page().textContent).toContain(message);
    s.page()
      .querySelector<HTMLAnchorElement>('#' + account.role + '-account-refresh')!
      .click();
    s.draw();
    expect(s.page().textContent).not.toContain(message);
    (await s.header()).flush(account.header, updated);
    (await s.summary()).flush(account.summary, updated);
    s.draw();
    expect(s.page().textContent).toContain('Information is up to date');
  });
});
