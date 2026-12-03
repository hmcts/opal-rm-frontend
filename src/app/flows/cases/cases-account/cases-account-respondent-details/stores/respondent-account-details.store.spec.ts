import { RESPONDENT_ACCOUNT_PARTY_MOCK } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-party.mock';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { Subject, throwError } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
  RespondentAccountRead,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
  RESPONDENT_ACCOUNT_HEADER_MOCK,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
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

  function recordRead<T>(results: Subject<RespondentAccountRead<T>>[]): Subject<RespondentAccountRead<T>> {
    const request = new Subject<RespondentAccountRead<T>>();
    results.push(request);
    return request;
  }

  beforeEach(() => {
    headerResults = [];
    summaryResults = [];
    partyResults = [];
    readParty.mockReset().mockImplementation(() => recordRead(partyResults));
    TestBed.configureTestingModule({
      providers: [
        { provide: GlobalStore, useValue: new GlobalStore() },
        RespondentAccountDetailsStore,
        AccountDetailsReadService,
        {
          provide: OpalMaintenanceService,
          useValue: {
            getRespondentAccountHeaderSummary: () => recordRead(headerResults),
            getRespondentAccountAtAGlance: () => recordRead(summaryResults),
            getRespondentDetails: readParty,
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

  it('waits for Header on direct party entry and after a recoverable Header failure', () => {
    state.open(11748, null, 'party');
    expect(partyResults).toHaveLength(0);
    expect(summaryResults).toHaveLength(0);
    headerResults[0].error(new Error('Synthetic failure'));
    expect(state.header().phase).toBe('error');
    expect(partyResults).toHaveLength(0);
    state.retry('header');
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    expect(readParty).toHaveBeenCalledExactlyOnceWith(11748, RESPONDENT_ACCOUNT_HEADER_MOCK.respondentAccountPartyId);
    reply(partyResults[0], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v1"');
    expect(state.party().data?.body).toEqual(RESPONDENT_ACCOUNT_PARTY_MOCK);
  });

  it('restarts a pending Header on tab entry and retries a failed party without reloading Header', () => {
    state.open(11748, null);
    state.open(11748, null, 'party');
    expect(headerResults[0].observed).toBe(false);
    expect(summaryResults[0].observed).toBe(false);
    expect(partyResults).toHaveLength(0);

    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    partyResults[0].error(new Error('Synthetic failure'));
    expect(state.header().phase).toBe('ready');
    expect(state.party().phase).toBe('error');

    state.retry('party');
    reply(partyResults[1], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v1"');
    expect(headerResults).toHaveLength(2);
    expect(readParty).toHaveBeenCalledTimes(2);
    expect(readParty).toHaveBeenLastCalledWith(11748, RESPONDENT_ACCOUNT_HEADER_MOCK.respondentAccountPartyId);
    expect(state.party().data?.body).toEqual(RESPONDENT_ACCOUNT_PARTY_MOCK);
  });

  it.each([null, 'W/"v3"', '"other"'])('retains a party warning after Refresh with token %s', (token) => {
    state.open(11748, null, 'party');
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    reply(partyResults[0], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v2"');
    state.refresh();
    expect(partyResults).toHaveLength(1);
    const nextId = RESPONDENT_ACCOUNT_HEADER_MOCK.respondentAccountPartyId + 1;
    reply(headerResults[1], { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountPartyId: nextId }, '"v3"');
    expect(state.party().data).toBeNull();
    expect(state.freshness().confirmed).toBe(false);
    expect(readParty).toHaveBeenLastCalledWith(11748, nextId);
    reply(partyResults[1], { ...RESPONDENT_ACCOUNT_PARTY_MOCK, respondentAccountPartyId: nextId }, token);
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
  });

  it('cancels party Refresh on a tab switch and uses the retained Header on re-entry', () => {
    state.open(11748, null, 'party');
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    reply(partyResults[0], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v2"');
    state.refresh();
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v3"');
    state.open(11748, null, 'summary');
    expect(partyResults[1].observed).toBe(false);
    reply(partyResults[1], RESPONDENT_ACCOUNT_PARTY_MOCK, '"v3"');
    expect(state.party().data).toBeNull();
    expect(state.freshness().confirmed).toBe(false);
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v3"');
    state.open(11748, null, 'party');
    expect(headerResults).toHaveLength(2);
    expect(partyResults).toHaveLength(3);
  });

  it('restarts the pending Header when leaving the party tab and reuses a settled Summary on return', () => {
    state.open(11748, null, 'party');
    state.open(11748, null);
    expect(headerResults[0].observed).toBe(false);
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v1"');
    state.open(11748, null, 'party');
    state.open(11748, null);
    expect(partyResults[0].observed).toBe(false);
    expect(summaryResults).toHaveLength(1);
    expect(state.summary().data?.body).toBe(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK);
  });

  it('drops the old party read when another account opens and suppresses data on terminal denial', () => {
    state.open(11748, null, 'party');
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    state.open(11749, null, 'party');
    expect(partyResults[0].observed).toBe(false);
    reply(headerResults[1], { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountId: 11749 }, '"v2"');
    expect(readParty).toHaveBeenLastCalledWith(11749, RESPONDENT_ACCOUNT_HEADER_MOCK.respondentAccountPartyId);
    partyResults[1].error(new HttpErrorResponse({ status: 403, error: { retriable: false } }));
    expect(state.unavailable()).toBe(true);
    expect(state.header().data).toBeNull();
    expect(state.party().data).toBeNull();
  });

  it('publishes the refreshed Header and waits for both reads to confirm', () => {
    state.open(11748, null);
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });

    state.refresh();
    expect(headerResults).toHaveLength(2);
    expect(summaryResults).toHaveLength(2);
    reply(headerResults[1], { ...RESPONDENT_ACCOUNT_HEADER_MOCK, arrears: 126.5 }, '"v2"');
    expect(state.header().data?.body.arrears).toBe(126.5);
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v2"', warning: false, confirmed: true });
    state.dismissConfirmation();
    expect(state.freshness()).toEqual({ baseline: '"v2"', warning: false, confirmed: false });
  });

  it.each([null, 'unquoted', 'W/"v2"', '"v3"'])('preserves warning and baseline with %s', (tag) => {
    state.open(11748, null);
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    state.refresh();
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v2"');
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, tag);
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
  });

  it('establishes the Header baseline when the Summary returns first without an ETag', () => {
    state.open(11748, null);
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, null);
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');

    expect(state.summary().phase).toBe('ready');
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: false, confirmed: false });
  });

  it('keeps the Header and retries only the failed Summary', () => {
    state.open(11748, null);
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v2"');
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
    state.retry('summary');
    state.retry('summary');
    expect(headerResults).toHaveLength(2);
    expect(summaryResults).toHaveLength(3);
    reply(summaryResults[2], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
  });

  it('recovers a failed Header Refresh without replacing the established baseline', () => {
    state.open(11748, null);
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    headerResults[1].error(new HttpErrorResponse({ status: 503 }));
    reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');

    state.retry('header');
    reply(headerResults[2], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v2"');

    expect(state.header().phase).toBe('ready');
    expect(summaryResults).toHaveLength(2);
    expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
  });

  it.each([
    [11749, null],
    [11748, 10],
  ] as const)('discards obsolete responses on a change to account %s and relationship %s', (accountId, applicantId) => {
    state.open(11748, null);
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    expect(state.freshness().baseline).toBe('"v1"');
    state.open(accountId, applicantId);
    expect(state.header().data).toBeNull();
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"obsolete"');
    expect(state.summary().phase).toBe('loading');
    expect(state.freshness()).toEqual({ baseline: null, warning: false, confirmed: false });
    reply(headerResults[1], { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountId: accountId }, '"v2"');
    reply(summaryResults[1], { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, respondentAccountId: accountId }, '"v2"');
    expect(state.freshness()).toEqual({ baseline: '"v2"', warning: false, confirmed: false });
  });

  it('cancels the other read when the shared interceptor starts terminal navigation', () => {
    state.open(11748, null);
    headerResults[0].error(new HttpErrorResponse({ status: 403, error: { retriable: false } }));
    expect(summaryResults[0].observed).toBe(false);
    expect(state.unavailable()).toBe(true);
    expect(state.header()).toEqual({ phase: 'unavailable', data: null, error: null });
  });

  it('skips the Summary request when the Header fails before the Summary subscribes', () => {
    const accessDenied = new HttpErrorResponse({ status: 403, error: { retriable: false } });
    vi.spyOn(TestBed.inject(OpalMaintenanceService), 'getRespondentAccountHeaderSummary').mockReturnValueOnce(
      throwError(() => accessDenied),
    );

    state.open(11748, null);

    expect(summaryResults).toHaveLength(0);
    expect(state.unavailable()).toBe(true);
    expect(state.summary().phase).toBe('unavailable');
  });

  it('retains the failed read banner after a later successful sibling clears shared error state', () => {
    state.open(11748, null);
    globalStore.setBannerError({
      ...GLOBAL_ERROR_STATE,
      error: true,
      title: 'Summary unavailable',
      message: 'The summary can be retried.',
    });
    summaryResults[0].error(new HttpErrorResponse({ status: 503 }));
    expect(globalStore.bannerError()).toEqual(GLOBAL_ERROR_STATE);

    globalStore.resetBannerError();
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    expect(state.summary().error).toEqual({
      title: 'Summary unavailable',
      message: 'The summary can be retried.',
      operationId: null,
    });
    expect(state.header().phase).toBe('ready');
  });

  it('settles an empty response stream with the shared banner and allows Retry', () => {
    state.open(11748, null);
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

    state.retry('summary');
    expect(summaryResults).toHaveLength(2);
    expect(headerResults).toHaveLength(1);
  });

  it('uses generic copy for a decoding failure without consuming unrelated banner state', () => {
    state.open(11748, null);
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

  it.each(['header-retry-first', 'summary-first'] as const)(
    'detects a mismatch after Header Retry with %s',
    (order) => {
      state.open(11748, null);
      headerResults[0].error(new HttpErrorResponse({ status: 503 }));
      state.retry('header');
      if (order === 'summary-first') reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
      reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
      if (order === 'header-retry-first') {
        expect(state.freshness()).toEqual({ baseline: '"v1"', warning: false, confirmed: false });
        reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
      }
      expect(state.header().phase).toBe('ready');
      expect(state.summary().phase).toBe('ready');
      expect(headerResults).toHaveLength(2);
      expect(summaryResults).toHaveLength(1);
      expect(state.freshness()).toEqual({ baseline: '"v1"', warning: true, confirmed: false });
    },
  );

  it.each(['header', 'summary'] as const)('cancels the sibling for a terminal %s Refresh failure', (read) => {
    state.open(11748, null);
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    const rejected = read === 'header' ? headerResults[1] : summaryResults[1];
    rejected.error(new HttpErrorResponse({ status: 403, error: { retriable: false } }));
    if (read === 'header') {
      expect(summaryResults[1].observed).toBe(false);
      reply(summaryResults[1], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    } else {
      expect(headerResults[1].observed).toBe(false);
      reply(headerResults[1], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v2"');
    }
    expect(state.freshness()).toEqual({ baseline: null, warning: false, confirmed: false });
    expect(state.header()).toEqual({ phase: 'unavailable', data: null, error: null });
    expect(state.summary()).toEqual({ phase: 'unavailable', data: null, error: null });

    state.open(11749, null);
    expect(state.unavailable()).toBe(false);
    expect(headerResults).toHaveLength(3);
    expect(summaryResults).toHaveLength(3);
  });

  it('keeps the in-flight requests when the account and relationship stay the same', () => {
    state.open(11748, null);
    state.open(11748, null);
    expect(headerResults).toHaveLength(1);
    expect(summaryResults).toHaveLength(1);
  });

  it('starts no Refresh without a warning or twice for one warning', () => {
    state.refresh();
    state.open(11748, null);
    reply(headerResults[0], RESPONDENT_ACCOUNT_HEADER_MOCK, '"v1"');
    state.refresh();
    expect(headerResults).toHaveLength(1);
    expect(summaryResults).toHaveLength(1);
    reply(summaryResults[0], RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, '"v2"');
    state.refresh();
    state.refresh();
    expect(headerResults).toHaveLength(2);
    expect(summaryResults).toHaveLength(2);
    expect(state.header().data?.etag).toBe('"v1"');
    expect(state.summary().data?.etag).toBe('"v2"');
  });

  it('stops further work and cancels the pending Summary after a terminal Header Retry failure', () => {
    state.open(11748, null);
    headerResults[0].error(new HttpErrorResponse({ status: 503 }));
    state.retry('header');
    headerResults[1].error(new HttpErrorResponse({ status: 500, error: { retriable: false } }));

    state.retry('header');
    expect(headerResults).toHaveLength(2);
    expect(summaryResults[0].observed).toBe(false);
  });

  it('cancels pending reads when the page state is destroyed', () => {
    state.open(11748, null);
    TestBed.resetTestingModule();
    expect(headerResults[0].observed).toBe(false);
    expect(summaryResults[0].observed).toBe(false);
  });
});
