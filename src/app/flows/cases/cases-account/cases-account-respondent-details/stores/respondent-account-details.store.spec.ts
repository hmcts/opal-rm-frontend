import { RESPONDENT_AUTHORITY_MOCKS as authorityMocks } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import type { RespondentAccountAuthority } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-authority.interface';
import { RESPONDENT_ACCOUNT_PARTY_MOCK } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-party.mock';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { Subject } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
  RespondentAccountRead,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
  RESPONDENT_ACCOUNT_HEADER_MOCK,
} from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { observeAccountTag } from '../../utils/account-details-freshness';
import { RespondentAccountDetailsStore } from './respondent-account-details.store';

describe('RespondentAccountDetailsStore', () => {
  let state: InstanceType<typeof RespondentAccountDetailsStore>;
  let globalStore: InstanceType<typeof GlobalStore>;
  let headerResults: Subject<RespondentAccountRead<RespondentAccountHeaderSummary>>[];
  let summaryResults: Subject<RespondentAccountRead<RespondentAccountAtAGlance>>[];

  let partyResults: Subject<RespondentAccountRead<RespondentAccountParty>>[];
  const readParty = vi.fn();
  let authorityResults: Subject<RespondentAccountRead<RespondentAccountAuthority>>[];

  function recordRead<T>(results: Subject<RespondentAccountRead<T>>[]): Subject<RespondentAccountRead<T>> {
    const request = new Subject<RespondentAccountRead<T>>();
    results.push(request);
    return request;
  }

  beforeEach(() => {
    headerResults = [];
    summaryResults = [];
    partyResults = [];
    authorityResults = [];
    readParty.mockReset().mockImplementation(() => recordRead(partyResults));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: GlobalStore, useValue: new GlobalStore() },
        RespondentAccountDetailsStore,
        AccountDetailsReadService,
        {
          provide: OpalMaintenanceService,
          useValue: {
            getRespondentAccountHeaderSummary: () => recordRead(headerResults),
            getRespondentAccountAtAGlance: () => recordRead(summaryResults),
            getRespondentDetails: readParty,
            getAuthorityDetails: () => recordRead(authorityResults),
          },
        },
      ],
    });
    state = TestBed.inject(RespondentAccountDetailsStore);
    globalStore = TestBed.inject(GlobalStore);
  });

  function reply<T>(result: Subject<RespondentAccountRead<T>>, body: T, etag: string | null): void {
    result.next({ body, etag });
    result.complete();
  }

  function openAccount(accountId = 11748, applicantId: number | null = null, etag: string | null = '"v1"') {
    state.open(
      {
        accountId,
        header: { body: { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountId: accountId }, etag },
        approvedOrigin: null,
      },
      applicantId,
    );
    state.selectTab('at-a-glance');
  }

  function openParty() {
    openAccount();
    state.selectTab('respondent');
    reply(partyResults[0], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v2"');
  }

  it('uses the refreshed relationship and drops the previous party before the new details arrive', () => {
    openParty();
    expect(state.refresh()).toBe(true);
    const nextHeader = { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountPartyId: 204 };
    reply(headerResults[0], nextHeader, '"v3"');
    expect(state.party().data).toBeNull();
    expect(readParty).toHaveBeenLastCalledWith(nextHeader.respondentAccountId, 204);
    reply(partyResults[1], { ...RESPONDENT_ACCOUNT_PARTY_MOCK, respondentAccountPartyId: 204 }, '"v3"');
    expect(state.freshness().confirmed).toBe(true);
    expect(state.party().data?.body.respondentAccountPartyId).toBe(204);
    state.selectTab('at-a-glance');
    expect(state.summary().data).toBeNull();
    expect(summaryResults[1].observed).toBe(true);
  });

  it('clears only the confirmation when switching to Authority, even if the read fails', () => {
    openParty();
    state.refresh();
    reply(headerResults[0], { ...RESPONDENT_ACCOUNT_HEADER_MOCK, arrears: 126.5 }, '"v3"');
    reply(partyResults[1], { ...RESPONDENT_ACCOUNT_PARTY_MOCK, age: 44 }, '"v3"');
    state.selectTab('respondent');
    expect(state.freshness().confirmed).toBe(true);
    expect(partyResults).toHaveLength(2);

    state.selectTab('authority');
    expect(state.authority().phase).toBe('loading');
    expect(state.freshness()).toEqual({ baseline: '"v3"', warning: false, confirmed: false });
    authorityResults[0].error(new Error('Empty Authority response'));
    expect(state.authority().phase).toBe('error');
    expect(state.freshness().confirmed).toBe(false);

    state.selectTab('respondent');
    reply(partyResults[2], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v3"');
    state.selectTab('authority');
    reply(authorityResults[1], authorityMocks.populated, '"v3"');
    expect(state.authority().phase).toBe('ready');
    expect(state.freshness().confirmed).toBe(false);
  });

  it('does not restore an overview confirmation after resuming an unversioned Respondent read', () => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v3"');
    expect(state.freshness().confirmed).toBe(true);
    state.selectTab('respondent');
    expect(state.freshness().confirmed).toBe(false);
    state.suspendActiveTabRead();
    expect(partyResults[0].observed).toBe(false);
    state.resumeActiveTabRead();
    reply(partyResults[1], RESPONDENT_ACCOUNT_PARTY_MOCK, null);
    expect(state.party().phase).toBe('ready');
    expect(state.freshness()).toEqual({ baseline: '"v3"', warning: false, confirmed: false });
  });

  it('restarts the interrupted Header refresh when switching from Respondent to At a glance', () => {
    openParty();
    state.refresh();
    state.suspendActiveTabRead();
    expect(headerResults[0].observed).toBe(false);
    state.selectTab('at-a-glance');
    state.resumeActiveTabRead();
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v3"');
    expect(state.freshness().confirmed).toBe(true);
    expect(partyResults).toHaveLength(1);
  });

  it('recovers a failed Header through Refresh before reloading party details', () => {
    openParty();
    state.selectTab('authority');
    state.selectTab('respondent');
    partyResults[1].error(new Error('Invalid party'));
    state.refresh();
    headerResults[0].error(new Error('Invalid Header'));
    expect(partyResults).toHaveLength(2);
    expect(state.refresh()).toBe(true);
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    reply(partyResults[2], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v3"');
    expect(state.refresh()).toBe(false);
    expect(state.freshness().confirmed).toBe(true);
    expect(partyResults).toHaveLength(3);
  });

  it('cancels a party read on account change and rejects late data after a terminal denial', () => {
    openAccount();
    state.selectTab('respondent');
    openAccount(11749);
    expect(partyResults[0].observed).toBe(false);
    state.selectTab('respondent');
    partyResults[1].error(new HttpErrorResponse({ status: 403, error: { retriable: false } }));
    reply(partyResults[0], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v1"');
    expect(state.unavailable()).toBe(true);
    expect(state.party().data).toBeNull();
  });

  it('reads Header first and waits for matching At a glance before confirming Refresh', () => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });

    state.refresh();
    expect(headerResults).toHaveLength(1);
    expect(summaryResults).toHaveLength(1);
    reply(headerResults[0], { ...RESPONDENT_ACCOUNT_HEADER_MOCK, arrears: 126.5 }, '"v2"');
    expect(summaryResults).toHaveLength(2);
    expect(state.header().data?.body.arrears).toBe(126.5);
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v2"', warning: false, confirmed: true });
    state.dismissConfirmation();
    expect(state.freshness()).toEqual({ baseline: '"v2"', warning: false, confirmed: false });
  });

  it.each([null, 'unquoted', 'W/"v2"', '"v3"'])('preserves warning and baseline with %s', (tag) => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v2"');
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, tag);
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
  });

  it('keeps the resolved Header baseline when the Summary has no ETag', () => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, null);

    expect(state.summary().phase).toBe('ready');
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: false, confirmed: false });
  });

  it('keeps the Header and reloads only the failed Summary on tab re-entry', () => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v2"');
    globalStore.setBannerError({
      ...GLOBAL_ERROR_STATE,
      error: true,
      title: 'Summary unavailable',
      message: 'Synthetic read failure',
    });
    summaryResults[1].error(new HttpErrorResponse({ status: 503 }));
    expect(globalStore.bannerError()).toEqual(GLOBAL_ERROR_STATE);
    expect(state.header().phase).toBe('ready');
    expect(state.summary().error?.message).toBe('Synthetic read failure');
    state.selectTab('respondent');
    state.selectTab('at-a-glance');
    state.selectTab('at-a-glance');
    expect(headerResults).toHaveLength(1);
    expect(summaryResults).toHaveLength(3);
    reply(summaryResults[2], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
  });

  it('recovers a failed Header when the user repeats Refresh', () => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    headerResults[0].error(new HttpErrorResponse({ status: 503 }));

    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
    state.refresh();
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v2"');

    expect(state.header().phase).toBe('ready');
    expect(summaryResults).toHaveLength(2);
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v2"', warning: false, confirmed: true });
  });

  it.each([
    [11749, null],
    [11748, 10],
  ] as const)('discards obsolete responses on a change to account %s and relationship %s', (accountId, applicantId) => {
    openAccount();
    expect(state.freshness().baseline).toBe('"v1"');
    openAccount(accountId, applicantId, '"v2"');
    expect(state.header().data?.body.respondentAccountId).toBe(accountId);
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"obsolete"');
    expect(state.summary().phase).toBe('loading');
    expect(state.freshness()).toEqual({ baseline: '"v2"', warning: false, confirmed: false });
    reply(summaryResults[1], { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, respondentAccountId: accountId }, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v2"', warning: false, confirmed: false });
  });

  it('retains the failed Summary banner when shared error state clears', () => {
    openAccount();
    globalStore.setBannerError({
      ...GLOBAL_ERROR_STATE,
      error: true,
      title: 'Summary unavailable',
      message: 'The summary can be retried.',
    });
    summaryResults[0].error(new HttpErrorResponse({ status: 503 }));
    expect(globalStore.bannerError()).toEqual(GLOBAL_ERROR_STATE);

    globalStore.resetBannerError();
    expect(state.summary().error).toEqual({
      title: 'Summary unavailable',
      message: 'The summary can be retried.',
      operationId: null,
    });
    expect(state.header().phase).toBe('ready');
  });

  it('settles an empty response stream with the shared banner', () => {
    openAccount();
    globalStore.setBannerError({
      ...GLOBAL_ERROR_STATE,
      error: true,
      title: 'Summary unavailable',
      message: 'The shared interceptor consumed the error.',
    });
    summaryResults[0].complete();
    expect(state.summary().phase).toBe('error');
    expect(state.summary().error?.title).toBe('Summary unavailable');
    expect(globalStore.bannerError()).toEqual(GLOBAL_ERROR_STATE);

    expect(summaryResults).toHaveLength(1);
    expect(headerResults).toHaveLength(0);
  });

  it('uses generic copy for a decoding failure without consuming unrelated banner state', () => {
    openAccount();
    const original = {
      ...GLOBAL_ERROR_STATE,
      error: true,
      title: 'Other request',
      message: 'Another feature reported this error.',
    };
    globalStore.setBannerError(original);
    summaryResults[0].error(new Error('Invalid respondent account response'));

    expect(state.summary().error).toEqual({
      title: 'There was a problem',
      message: 'You can try again. If the problem persists, contact the service desk.',
      operationId: null,
    });
    expect(globalStore.bannerError()).toEqual(original);
  });

  it('clears confirmation when a later comparable tag differs', () => {
    expect(observeAccountTag({ baseline: '"v2"', warning: false, confirmed: true }, '"v3"')).toEqual({
      baseline: '"v2"',
      warning: true,
      confirmed: false,
    });
  });

  it('shows no freshness warning when the resolved Header has no version', () => {
    openAccount(11748, null, null);
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');

    expect(state.header().phase).toBe('ready');
    expect(state.summary().phase).toBe('ready');
    expect(state.freshness()).toEqual({ baseline: null, warning: false, confirmed: false });
  });

  it.each(['header', 'summary'] as const)('clears the account after a terminal %s Refresh failure', (read) => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    if (read === 'summary') reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v2"');
    const rejected = read === 'header' ? headerResults[0] : summaryResults[1];
    rejected.error(new HttpErrorResponse({ status: 403, error: { retriable: false } }));
    const summaryCount = read === 'header' ? 1 : 2;
    expect(summaryResults).toHaveLength(summaryCount);
    expect(state.freshness()).toEqual({ baseline: null, warning: false, confirmed: false });
    expect(state.header()).toEqual({ phase: 'unavailable', data: null, error: null });
    expect(state.summary()).toEqual({ phase: 'unavailable', data: null, error: null });

    openAccount(11749);
    expect(state.unavailable()).toBe(false);
    expect(headerResults).toHaveLength(1);
    expect(summaryResults).toHaveLength(summaryCount + 1);
  });

  it('keeps the in-flight requests when the account and relationship stay the same', () => {
    openAccount();
    openAccount();
    expect(headerResults).toHaveLength(0);
    expect(summaryResults).toHaveLength(1);
  });

  it('starts no Refresh without a warning or twice for one warning', () => {
    state.refresh();
    openAccount();
    state.refresh();
    expect(headerResults).toHaveLength(0);
    expect(summaryResults).toHaveLength(1);
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    state.refresh();
    expect(headerResults).toHaveLength(1);
    expect(summaryResults).toHaveLength(1);
    expect(state.header().data?.etag).toBe('"v1"');
    expect(state.summary().data?.etag).toBe('"v2"');
  });

  it('refreshes Header then Authority, changes displayed data and confirms only after both reads', () => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.selectTab('authority');
    reply(authorityResults[0], authorityMocks.populated, '"v2"');
    expect(state.refresh()).toBe(true);
    expect(state.refresh()).toBe(false);
    expect(authorityResults).toHaveLength(1);
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    expect(authorityResults).toHaveLength(2);
    expect(state.refresh()).toBe(false);
    expect(state.freshness().confirmed).toBe(false);
    reply(authorityResults[1], authorityMocks.none, '"v3"');
    expect(state.authority().data?.body).toEqual(authorityMocks.none);
    expect(state.freshness()).toEqual({ baseline: '"v3"', warning: false, confirmed: true });
    expect(summaryResults).toHaveLength(1);
    expect(partyResults).toHaveLength(0);
    state.selectTab('at-a-glance');
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v4"');
    expect(state.freshness().warning).toBe(true);
  });

  it('cancels the pending tab read on leaving and only compares the next selection', () => {
    openAccount();
    state.selectTab('respondent');
    expect(summaryResults[0].observed).toBe(false);
    state.selectTab('at-a-glance');

    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"obsolete"');
    expect(state.summary().phase).toBe('loading');
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v1"');
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: false, confirmed: false });
    expect(headerResults).toHaveLength(0);
  });

  it('cancels the pending Summary after a terminal Header Refresh failure', () => {
    openAccount();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    state.selectTab('respondent');
    state.selectTab('at-a-glance');
    expect(summaryResults[1].observed).toBe(true);
    headerResults[0].error(new HttpErrorResponse({ status: 500, error: { retriable: false } }));

    state.refresh();
    state.selectTab('respondent');
    state.selectTab('at-a-glance');
    expect(headerResults).toHaveLength(1);
    expect(summaryResults).toHaveLength(2);
    expect(summaryResults[1].observed).toBe(false);
  });

  it('cancels pending reads when the page state is destroyed', () => {
    openAccount();
    TestBed.resetTestingModule();
    expect(summaryResults[0].observed).toBe(false);
  });
  function openAuthority() {
    state.open({
      accountId: 11748,
      header: { body: RESPONDENT_ACCOUNT_HEADER_MOCK, etag: '"v1"' },
      approvedOrigin: null,
    });
    state.selectTab('authority');
  }

  it('loads only Authority, refetches on re-entry and retains Header after a recoverable failure', () => {
    openAuthority();
    expect(headerResults).toHaveLength(0);
    expect(summaryResults).toHaveLength(0);
    expect(partyResults).toHaveLength(0);
    authorityResults[0].error(new Error('Invalid Authority response'));
    expect(state.authority().phase).toBe('error');
    expect(state.header().phase).toBe('ready');
    state.selectTab('respondent');
    state.selectTab('authority');
    state.selectTab('authority');
    expect(authorityResults).toHaveLength(2);
    reply(authorityResults[1], authorityMocks.populated, '"v2"');
    expect(state.freshness().warning).toBe(true);
  });

  it.each([null, 'unquoted', 'W/"v2"', '"different"'])(
    'keeps the warning when Authority Refresh has token %s',
    (tag) => {
      openAuthority();
      reply(authorityResults[0], authorityMocks.populated, '"v2"');
      state.refresh();
      reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
      reply(authorityResults[1], authorityMocks.retainedReferences, tag);
      expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
      expect(state.authority().data?.body).toEqual(authorityMocks.retainedReferences);
    },
  );

  it('does not start Authority when Refresh Header fails, then recovers via Refresh', () => {
    openAuthority();
    reply(authorityResults[0], authorityMocks.populated, '"v2"');
    state.refresh();
    headerResults[0].error(new Error('Header unavailable'));
    expect(authorityResults).toHaveLength(1);
    expect(state.refresh()).toBe(true);
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    authorityResults[1].error(new Error('Authority unavailable'));
    expect(state.freshness().confirmed).toBe(false);
    expect(state.authority().error).toBeTruthy();
    expect(state.refresh()).toBe(true);
    reply(headerResults[2], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    reply(authorityResults[2], authorityMocks.partial, '"v3"');
    expect(state.freshness().confirmed).toBe(true);
  });

  it('reloads Authority with the retained account ID on tab re-entry after a failed Header Refresh', () => {
    openAuthority();
    reply(authorityResults[0], authorityMocks.populated, '"v2"');
    state.refresh();
    headerResults[0].error(new Error('Header unavailable'));
    state.selectTab('at-a-glance');
    state.selectTab('authority');
    expect(state.header().phase).toBe('error');
    expect(headerResults).toHaveLength(1);
    expect(authorityResults).toHaveLength(2);
    reply(authorityResults[1], authorityMocks.partial, '"v2"');
    expect(state.authority().data?.body).toEqual(authorityMocks.partial);
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
    state.selectTab('respondent');
    expect(readParty).not.toHaveBeenCalled();
    expect(state.refresh()).toBe(true);
  });

  it.each(['initial', 'refresh-header', 'refresh-tab'] as const)(
    'resumes %s Authority work after rejected navigation',
    (phase) => {
      openAuthority();
      if (phase !== 'initial') {
        reply(authorityResults[0], authorityMocks.populated, '"v2"');
        state.refresh();
        if (phase === 'refresh-tab') reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
      }
      state.suspendActiveTabRead();
      state.suspendActiveTabRead();
      expect(authorityResults.at(-1)?.observed).toBe(false);
      state.resumeActiveTabRead();
      if (phase !== 'initial') reply(headerResults.at(-1)!, RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
      reply(authorityResults.at(-1)!, authorityMocks.partial, '"v3"');
      expect(state.authority().phase).toBe('ready');
      expect(state.authority().data?.body).toEqual(authorityMocks.partial);
      expect(state.freshness().confirmed).toBe(phase !== 'initial');
    },
  );

  it('restarts an interrupted Header Refresh for the newly selected Authority panel', () => {
    openParty();
    state.refresh();
    state.suspendActiveTabRead();
    state.selectTab('authority');
    state.resumeActiveTabRead();
    expect(headerResults[0].observed).toBe(false);
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    reply(authorityResults[0], authorityMocks.populated, '"v3"');
    expect(state.freshness().confirmed).toBe(true);
    expect(partyResults).toHaveLength(1);
  });

  it('cancels the old account at navigation start and never accepts its late terminal failure', () => {
    state.suspendActiveTabRead();
    state.resumeActiveTabRead();
    openAuthority();
    state.suspendActiveTabRead();
    expect(authorityResults[0].observed).toBe(false);
    openAccount(11749);
    state.resumeActiveTabRead();
    authorityResults[0].error(new HttpErrorResponse({ status: 403, error: { retriable: false } }));
    expect(state.unavailable()).toBe(false);
    expect(state.authority().data).toBeNull();
    expect(state.header().data?.body.respondentAccountId).toBe(11749);
  });

  it('clears Authority after a terminal refusal and prevents further reads', () => {
    openAuthority();
    authorityResults[0].error(new HttpErrorResponse({ status: 403, error: { retriable: false } }));
    expect(state.authority()).toEqual({ phase: 'unavailable', data: null, error: null });
    state.selectTab('respondent');
    expect(state.refresh()).toBe(false);
    expect(partyResults).toHaveLength(0);
  });
  it.each(['at-a-glance', 'respondent', 'authority'] as const)(
    'retains failed action setup as the %s read error instead of erasing it with a resumed request',
    (tab) => {
      openAccount();
      state.selectTab(tab);
      state.suspendActiveTabRead();
      const failure = {
        ...GLOBAL_ERROR_STATE,
        error: true,
        title: 'Change unavailable',
        message: 'Try the action again.',
        operationId: 'CHANGE-SETUP',
      };
      globalStore.setBannerError(failure);
      state.resumeActiveTabRead();
      const slots = { 'at-a-glance': state.summary(), respondent: state.party(), authority: state.authority() };
      expect(slots[tab].phase).toBe('error');
      expect(slots[tab].error?.operationId).toBe('CHANGE-SETUP');
      expect(globalStore.bannerError()).toEqual(GLOBAL_ERROR_STATE);
      state.suspendActiveTabRead();
      globalStore.setBannerError({ ...failure, operationId: 'CHANGE-SETUP-AGAIN' });
      state.resumeActiveTabRead();
      const repeated = { 'at-a-glance': state.summary(), respondent: state.party(), authority: state.authority() };
      expect(repeated[tab].error?.operationId).toBe('CHANGE-SETUP-AGAIN');
      expect(globalStore.bannerError()).toEqual(GLOBAL_ERROR_STATE);
      state.resumeActiveTabRead();
      expect(
        { 'at-a-glance': state.summary(), respondent: state.party(), authority: state.authority() }[tab].error
          ?.operationId,
      ).toBe('CHANGE-SETUP-AGAIN');

      expect(headerResults).toHaveLength(0);
      state.selectTab(tab === 'authority' ? 'respondent' : 'authority');
      state.selectTab(tab);
      expect(
        { 'at-a-glance': state.summary(), respondent: state.party(), authority: state.authority() }[tab].phase,
      ).toBe('loading');
    },
  );

  it('restores the retained Header and permits Refresh after failed Change setup interrupts a pending Header', () => {
    openAuthority();
    reply(authorityResults[0], authorityMocks.populated, '"v2"');
    state.refresh();
    state.suspendActiveTabRead();
    globalStore.setBannerError({
      ...GLOBAL_ERROR_STATE,
      error: true,
      title: 'Change unavailable',
      message: 'Try again.',
    });
    state.resumeActiveTabRead();
    expect(state.header().phase).toBe('ready');
    expect(state.authority().data?.body).toEqual(authorityMocks.populated);
    expect(state.authority().phase).toBe('error');
    expect(state.refresh()).toBe(true);
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    reply(authorityResults[1], authorityMocks.partial, '"v3"');
    expect(state.freshness().confirmed).toBe(true);
    expect(state.authority().error).toBeNull();
  });
});
