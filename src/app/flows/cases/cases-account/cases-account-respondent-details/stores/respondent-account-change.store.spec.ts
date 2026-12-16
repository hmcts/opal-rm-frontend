import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { EMPTY, firstValueFrom, of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_EDIT_PARTY_MOCK as party } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { RespondentAccountChangeMapperService } from '../services/respondent-account-change-mapper.service';
import { RespondentAccountChangeStore } from './respondent-account-change.store';

describe('Respondent account editor state', () => {
  const permission = { hasPermissionAccess: vi.fn(), hasBusinessUnitPermissionAccess: vi.fn() };
  const navigation = vi.fn();
  const banner = { error: false, title: '', message: '', operationId: null };
  const api = {
    getRespondentAccountHeaderSummary: vi.fn(),
    getRespondentDetails: vi.fn(),
    getCountries: vi.fn(),
    replaceRespondentAccountParty: vi.fn(),
  };
  let state: InstanceType<typeof RespondentAccountChangeStore>;
  beforeEach(() => {
    vi.resetAllMocks();
    permission.hasPermissionAccess.mockReturnValue(true);
    permission.hasBusinessUnitPermissionAccess.mockReturnValue(true);
    navigation.mockResolvedValue(true);
    api.getRespondentAccountHeaderSummary.mockReturnValue(of({ body: header, etag: '"original"' }));
    api.getRespondentDetails.mockReturnValue(of({ body: party, etag: '"original"' }));
    api.getCountries.mockReturnValue(
      of({ count: 1, refData: [{ country_id: 1, country_name: 'Poland', active: true }] }),
    );
    api.replaceRespondentAccountParty.mockReturnValue(of(new HttpResponse({ body: { ...party, version: 'saved' } })));
    TestBed.configureTestingModule({
      providers: [
        RespondentAccountChangeStore,
        RespondentAccountChangeMapperService,
        AccountDetailsReadService,
        { provide: OpalMaintenanceService, useValue: api },
        {
          provide: PermissionsService,
          useValue: permission,
        },
        { provide: Router, useValue: { navigate: navigation } },
        {
          provide: GlobalStore,
          useValue: {
            userState: () => ({ business_unit_users: [{}] }),
            bannerError: () => banner,
            resetBannerError: vi.fn(),
          },
        },
      ],
    });
    state = TestBed.inject(RespondentAccountChangeStore);
  });

  it('opens Header first and only publishes a complete form', () => {
    const held = new Subject<{ body: typeof header; etag: string }>();
    api.getRespondentAccountHeaderSummary.mockReturnValue(held);
    state.load(header.respondentAccountId);
    expect(state.loading()).toBe(true);
    expect(api.getRespondentDetails).not.toHaveBeenCalled();
    held.next({ body: header, etag: 'header' });
    held.complete();
    expect(state.entry()?.form.create_casefile_respondent_details_first_names).toBe('Synthetic');
    expect(state.loading()).toBe(false);
  });

  it('retains original version and edits during an unconfirmed empty response, allowing deliberate retry', async () => {
    state.load(header.respondentAccountId);
    state.setDirty(true);
    api.replaceRespondentAccountParty.mockReturnValueOnce(EMPTY);
    const form = state.entry()!.form;
    expect(await firstValueFrom(state.save(form))).toBe(false);
    expect(state.pending()).toBe(false);
    expect(state.dirty()).toBe(true);
    expect(state.phase()).toBe('editing');
    expect(state.error()).not.toBeNull();
    expect(api.replaceRespondentAccountParty).toHaveBeenCalledTimes(1);
    expect(await firstValueFrom(state.save(form))).toBe(true);
    expect(api.replaceRespondentAccountParty.mock.calls.map((call) => call[2])).toEqual(['"original"', '"original"']);
    expect(state.takeSaved(header.respondentAccountId)).toBe(true);
    expect(state.takeSaved(header.respondentAccountId)).toBe(false);
  });

  it.each([409, 403, 500])('allows a genuine terminal %s redirect and discards dirty state', async (status) => {
    state.load(header.respondentAccountId);
    state.setDirty(true);
    api.replaceRespondentAccountParty.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status, error: { retriable: false } })),
    );
    expect(await firstValueFrom(state.save(state.entry()!.form))).toBe(false);
    expect(state.phase()).toBe('terminal');
    expect(state.dirty()).toBe(false);
    expect(state.pending()).toBe(false);
  });

  it('prevents duplicate writes and ignores late completions from an earlier account', () => {
    state.load(header.respondentAccountId);
    state.setDirty(true);
    const held = new Subject<HttpResponse<unknown>>();
    api.replaceRespondentAccountParty.mockReturnValue(held);
    state.save(state.entry()!.form).subscribe();
    state.save(state.entry()!.form).subscribe();
    expect(api.replaceRespondentAccountParty).toHaveBeenCalledOnce();
    state.close();
    state.load(header.respondentAccountId);
    held.next(new HttpResponse({ body: party }));
    held.complete();
    expect(state.phase()).toBe('editing');
    expect(state.savedAccountId()).toBeNull();
    expect(state.pending()).toBe(false);
  });

  it('refuses malformed edit context without making the read-only response invalid', () => {
    api.getRespondentDetails.mockReturnValue(
      of({ body: { ...party, address: { lines: ['1 Example Road'] } }, etag: 'version' }),
    );
    state.load(header.respondentAccountId);
    expect(state.entry()).toBeNull();
    expect(state.error()).not.toBeNull();
    expect(state.loading()).toBe(false);
  });
  it.each([503, 409])('keeps a Header %s failure local and does not open blank editable data', (status) => {
    api.getRespondentAccountHeaderSummary.mockReturnValue(
      status === 409 ? EMPTY : throwError(() => new HttpErrorResponse({ status, error: { retriable: true } })),
    );
    state.load(header.respondentAccountId);
    expect(state.entry()).toBeNull();
    expect(state.error()).not.toBeNull();
    expect(state.loading()).toBe(false);
    expect(api.getRespondentDetails).not.toHaveBeenCalled();
  });

  it('respects terminal read failure and never loads related personal data', () => {
    api.getRespondentAccountHeaderSummary.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403, error: { retriable: false } })),
    );
    state.load(header.respondentAccountId);
    expect(state.phase()).toBe('terminal');
    expect(state.entry()).toBeNull();
    expect(api.getRespondentDetails).not.toHaveBeenCalled();
  });

  it.each(['getRespondentDetails', 'getCountries'] as const)(
    'does not publish incomplete data after %s fails',
    (method) => {
      api[method].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503, error: { retriable: true } })));
      state.load(header.respondentAccountId);
      expect(state.entry()).toBeNull();
      expect(state.error()).not.toBeNull();
      expect(state.loading()).toBe(false);
    },
  );

  it.each([{ refData: [] }, { refData: [{ country_id: 999, country_name: 'Unknown', active: true }] }])(
    'rejects missing or unrelated authoritative countries %s',
    ({ refData }) => {
      api.getCountries.mockReturnValue(of({ count: refData.length, refData }));
      state.load(header.respondentAccountId);
      expect(state.entry()).toBeNull();
      expect(state.error()).not.toBeNull();
    },
  );

  it('keeps unknown age absent and ignores inactive choices for a sparse editable record', () => {
    api.getRespondentDetails.mockReturnValue(
      of({
        body: { ...party, age: undefined, aliases: undefined, thirdParty: undefined, employment: null },
        etag: 'token',
      }),
    );
    api.getCountries.mockReturnValue(
      of({
        count: 2,
        refData: [
          { country_id: 1, country_name: 'Poland', active: true },
          { country_id: 2, country_name: 'Inactive', active: false },
        ],
      }),
    );
    state.load(header.respondentAccountId);
    expect(state.entry()?.context).toMatchObject({ age: null });
    expect(state.entry()?.countries).toHaveLength(1);
  });

  it('cancels a pending initial read before another session starts', () => {
    const held = new Subject<{ body: typeof header; etag: string }>();
    api.getRespondentAccountHeaderSummary.mockReturnValueOnce(held);
    state.load(header.respondentAccountId);
    state.close();
    state.load(header.respondentAccountId);
    held.next({ body: header, etag: 'late' });
    held.complete();
    expect(state.entry()?.key).toBe(3);
    expect(state.loading()).toBe(false);
    expect(api.getRespondentDetails).toHaveBeenCalledOnce();
  });

  it.each([
    new HttpErrorResponse({ status: 503, error: { retriable: true } }),
    new HttpErrorResponse({ status: 0 }),
    new Error('Malformed response'),
  ])('retains edits and the original token after recoverable or unknown failure', async (error) => {
    state.load(header.respondentAccountId);
    state.setDirty(true);
    api.replaceRespondentAccountParty.mockReturnValue(throwError(() => error));
    expect(await firstValueFrom(state.save(state.entry()!.form))).toBe(false);
    expect(state.dirty()).toBe(true);
    expect(state.phase()).toBe('editing');
    expect(state.entry()?.party.etag).toBe('"original"');
    expect(state.pending()).toBe(false);
    expect(state.savedAccountId()).toBeNull();
  });

  it('refuses writes outside an editable session and ignores dirty emissions after confirmation', async () => {
    expect(await firstValueFrom(state.save({} as never))).toBe(false);
    state.load(header.respondentAccountId);
    expect(await firstValueFrom(state.save(state.entry()!.form))).toBe(true);
    state.setDirty(true);
    expect(state.dirty()).toBe(false);
    expect(await firstValueFrom(state.save(state.entry()!.form))).toBe(false);
    expect(api.replaceRespondentAccountParty).toHaveBeenCalledOnce();
  });

  it('does not clear pending when a child clean emission occurs during a save', () => {
    state.load(header.respondentAccountId);
    state.setDirty(true);
    const held = new Subject<HttpResponse<unknown>>();
    api.replaceRespondentAccountParty.mockReturnValue(held);
    state.save(state.entry()!.form).subscribe();
    state.setDirty(false);
    expect(state.dirty()).toBe(true);
    expect(state.pending()).toBe(true);
    held.next(new HttpResponse({ body: party }));
    held.complete();
    expect(state.pending()).toBe(false);
    expect(state.dirty()).toBe(false);
  });

  it('waits for the current write even when the pending stream last reported an idle editor', () => {
    state.load(header.respondentAccountId);
    TestBed.tick();
    const held = new Subject<HttpResponse<unknown>>();
    api.replaceRespondentAccountParty.mockReturnValue(held);
    state.save(state.entry()!.form).subscribe();
    const settled = vi.fn();
    state.whenSaveSettled().subscribe(settled);
    expect(settled).not.toHaveBeenCalled();
    TestBed.tick();
    expect(settled).not.toHaveBeenCalled();
    held.next(new HttpResponse({ body: party }));
    held.complete();
    TestBed.tick();
    expect(settled).toHaveBeenCalledOnce();
    expect(state.pending()).toBe(false);
    expect(state.phase()).toBe('saved');
  });

  it.each(['respondentAccountId', 'respondentAccountPartyId', 'partyId'] as const)(
    'validates the freshly read %s instead of using the saved response as editable data',
    async (key) => {
      state.load(header.respondentAccountId);
      state.setDirty(true);
      const other = { ...party, [key]: party[key] + 1 };
      api.replaceRespondentAccountParty.mockReturnValue(of(new HttpResponse({ body: other })));
      expect(await firstValueFrom(state.save(state.entry()!.form))).toBe(true);
      expect(state.dirty()).toBe(false);
      expect(await firstValueFrom(state.save(state.entry()!.form))).toBe(false);
      expect(api.replaceRespondentAccountParty).toHaveBeenCalledOnce();

      api.getRespondentDetails.mockReturnValue(of({ body: other, etag: '"saved"' }));
      state.load(header.respondentAccountId);
      expect(state.entry()).toBeNull();
      expect(state.error()).not.toBeNull();
    },
  );

  it.each([false, true])('preserves the saved receipt only for the immediate account return: %s', async (returning) => {
    state.load(header.respondentAccountId);
    expect(await firstValueFrom(state.save(state.entry()!.form))).toBe(true);
    if (returning) state.close(true);
    else state.close();
    expect(state.takeSaved(header.respondentAccountId)).toBe(returning);
    expect(state.takeSaved(header.respondentAccountId)).toBe(false);
    expect(state.entry()).toBeNull();
  });
  it.each(['hidden', 'denied'])(
    'rechecks %s amendment access against the editor Header before reading personal data',
    (access) => {
      permission.hasBusinessUnitPermissionAccess.mockReturnValue(false);
      permission.hasPermissionAccess.mockReturnValue(access !== 'hidden');
      state.load(header.respondentAccountId);
      expect(state.entry()).toBeNull();
      expect(state.phase()).toBe('terminal');
      expect(api.getRespondentDetails).not.toHaveBeenCalled();
      expect(navigation).toHaveBeenCalledWith(
        access === 'denied'
          ? ['/cases/account/respondent', header.respondentAccountId, 'respondent', 'change', 'permission-denied']
          : ['/error/permission-denied'],
      );
    },
  );
});
