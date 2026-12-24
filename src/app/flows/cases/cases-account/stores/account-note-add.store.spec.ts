import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { defer, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountNoteConfig } from '../routing/interfaces/account-note-config.interface';
import type { AccountNoteHeader } from '../routing/interfaces/account-note-header.interface';
import { ACCOUNT_NOTE_CONFIG } from '../routing/resolvers/account-note-add.resolver';
import { AccountDetailsReadService, type AccountDetailsReadError } from '../services/account-details-read.service';
import type { AccountDetailsRead } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import { AccountNoteAddStore } from './account-note-add.store';

const header: AccountNoteHeader = {
  accountId: 11748,
  businessUnitId: 44,
  accountNumber: 'TEST-11748',
  displayName: 'Example',
};
const entry = {
  ...header,
  recordType: 'respondent account',
  etag: '"7"',
  returnTab: 'authority',
} as const;
const save = { kind: 'save', text: '  \n  ' } as const;
const problem = { title: 'There was a problem', message: 'Try again', operationId: 'READ-9' };
function setup() {
  const writes: Subject<HttpResponse<unknown>>[] = [];
  const headers: Subject<AccountDetailsRead<AccountNoteHeader>>[] = [];
  const post = vi.fn<OpalMaintenanceService['addAccountNote']>(() =>
    defer(() => {
      const request = new Subject<HttpResponse<unknown>>();
      writes.push(request);
      return request;
    }),
  );
  const read = vi.fn(() => {
    const request = new Subject<AccountDetailsRead<AccountNoteHeader>>();
    headers.push(request);
    return request;
  });
  const config: AccountNoteConfig = {
    action: 'note',
    entity: 'note',
    recordType: 'respondent account',
    idParam: 'accountId',
    accountRoute: '/cases/account/respondent',
    tabs: ['authority'],
    navigationInfo: {},
    header: read,
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      AccountDetailsReadService,
      AccountNoteAddStore,
      { provide: ACCOUNT_NOTE_CONFIG, useValue: config },
      { provide: OpalMaintenanceService, useValue: { addAccountNote: post } },
    ],
  });
  const global = TestBed.inject(GlobalStore);
  const grant = (owner = 44, permissions = [6, 32]) => {
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.business_unit_users = [
      {
        ...user.business_unit_users[0],
        business_unit_id: owner,
        permissions: permissions.map((permission_id) => ({ permission_id, permission_name: 'Test' })),
      },
    ];
    global.setUserState(user);
  };
  grant();
  const store = TestBed.inject(AccountNoteAddStore);
  const editor = store.editor;
  editor.begin(11748);
  editor.initialise({ status: 'ready', entry });
  editor.setDirty(true);
  const result = vi.fn();
  const submit = () => editor.save(save).subscribe(result);
  const fail = (banner: AccountDetailsReadError = problem) =>
    global.setBannerError({ ...GLOBAL_ERROR_STATE, ...banner, error: true });
  return { store, editor, submit, result, post, read, writes, headers, grant, fail };
}

describe('Account note write', () => {
  it.each([201, 200, 204])('settles a single %i and consumes the receipt once', (status) => {
    const { editor, submit, writes, post, result } = setup();
    submit();
    submit();
    expect(writes).toHaveLength(1);
    expect(post).toHaveBeenCalledWith(expect.objectContaining(entry), save.text);
    expect(editor.pending()).toBe(true);
    expect(editor.dirty()).toBe(true);
    expect(result).not.toHaveBeenCalled();
    writes[0].next(new HttpResponse({ status }));
    writes[0].complete();
    expect(result.mock.calls).toEqual([[true]]);
    expect(editor.pending()).toBe(false);
    expect(editor.dirty()).toBe(false);
    expect(editor.phase()).toBe('saved');
    submit();
    expect(writes).toHaveLength(1);
    editor.close(true);
    expect(editor.takeSaved(11748)).toBe(true);
    expect(editor.takeSaved(11748)).toBe(false);
  });
  it.each(['discard', 'switch', 'elsewhere'])('does not carry success after %s', (reason) => {
    const { editor, submit, writes } = setup();
    submit();
    writes[0].next(new HttpResponse({ status: 201 }));
    writes[0].complete();
    editor.close(reason !== 'discard');
    if (reason === 'switch') editor.begin(11749);
    if (reason === 'elsewhere') expect(editor.takeSaved(11749)).toBe(false);
    expect(editor.takeSaved(11748)).toBe(false);
  });
});
describe('Shared failure behaviour', () => {
  it.each(['empty', 'previous banner', 'timeout', 'rejection'])(
    'retains the exact version after %s until a deliberate retry',
    (failure) => {
      const { editor, submit, result, writes, read, post, fail } = setup();
      if (failure === 'previous banner') fail();
      submit();
      if (failure === 'rejection') fail();
      if (failure === 'empty' || failure === 'previous banner') writes[0].complete();
      else
        writes[0].error(new HttpErrorResponse({ status: failure === 'timeout' ? 0 : 503, error: { retriable: true } }));
      expect(result.mock.calls).toEqual([[false]]);
      expect(editor.error()).toEqual(
        failure === 'timeout' || failure === 'empty'
          ? {
              ...problem,
              message: 'You can try again. If the problem persists, contact the service desk.',
              operationId: null,
            }
          : problem,
      );
      expect(editor.dirty()).toBe(true);
      expect(editor.pending()).toBe(false);
      expect(editor.takeSaved(11748)).toBe(false);
      expect(writes).toHaveLength(1);
      submit();
      expect(post.mock.calls.map(([context, text]) => [context.etag, text])).toEqual([
        [entry.etag, save.text],
        [entry.etag, save.text],
      ]);
      expect(read).not.toHaveBeenCalled();
    },
  );
  it.each([400, 403, 409, 413, 500])('yields to terminal redirect %i without further writes', (status) => {
    const { editor, submit, writes, read } = setup();
    submit();
    writes[0].error(new HttpErrorResponse({ status, error: { retriable: false } }));
    expect(editor.phase()).toBe('terminal');
    expect(editor.dirty()).toBe(false);
    expect(editor.entry()).toBeNull();
    expect(editor.takeSaved(11748)).toBe(false);
    submit();
    expect(writes).toHaveLength(1);
    expect(read).not.toHaveBeenCalled();
  });
});
describe('one fresh admission after a conflict', () => {
  const refresh = { kind: 'refresh' } as const;
  const conflict = {
    title: 'Account updated',
    message: 'Check the new account details before saving.',
    operationId: 'WRITE-9',
  };
  const newer = { body: { ...header, accountNumber: 'UPDATED', displayName: 'REVISED' }, etag: '"8"' };
  function reject(s: ReturnType<typeof setup>, index = 0, operationId: string | null = conflict.operationId) {
    s.fail({ ...conflict, operationId });
    s.writes[index].complete();
  }
  it('locks separately, keeps the keyed entry, takes one snapshot per recovery and writes only on request', () => {
    const s = setup();
    const { editor, store, submit, headers, grant, result, writes, post } = s;
    const original = editor.entry();
    editor.save(refresh).subscribe(result);
    expect(headers).toHaveLength(0);
    submit();
    grant(93);
    reject(s);
    grant(44);
    expect(editor.pending()).toBe(false);
    expect(editor.dirty()).toBe(true);
    expect(store.refreshing()).toBe(true);
    expect(editor.error()).toBeNull();
    expect(store.context()).toEqual(original);
    submit();
    editor.save(refresh).subscribe(result);
    expect(headers).toHaveLength(1);
    expect(writes).toHaveLength(1);
    expect(result).not.toHaveBeenCalled();
    headers[0].next({ ...newer, body: { ...newer.body, businessUnitId: 93 } });
    expect(result.mock.calls).toEqual([[false]]);
    expect(editor.entry()).toBe(original);
    expect(editor.error()).toEqual(conflict);
    expect(store.context()).toEqual({
      ...original,
      etag: '"8"',
      businessUnitId: 93,
      accountNumber: 'UPDATED',
      displayName: 'REVISED',
    });
    expect(store.refreshing()).toBe(false);
    expect(store.stale()).toBe(false);
    expect(editor.takeSaved(11748)).toBe(false);
    submit();
    expect(post.mock.calls[1][0]).toEqual(store.context());
    reject(s, 1, null);
    headers[1].next(newer);
    expect(editor.error()).toEqual({ ...conflict, operationId: null });
    expect(writes).toHaveLength(2);
  });
  it('retains a committed but unacknowledged version until a manual old-version retry conflicts', () => {
    const s = setup();
    s.submit();
    let version = 7,
      accepted = 0;
    function receive(i: number) {
      if (s.post.mock.calls[i][0].etag !== '"' + version + '"') {
        reject(s, i);
        return;
      }
      version++;
      accepted++;
      s.writes[i].error(new HttpErrorResponse({ status: 408, error: { retriable: true } }));
    }
    receive(0);
    expect(s.headers).toHaveLength(0);
    expect(s.writes).toHaveLength(1);
    s.submit();
    receive(1);
    s.headers[0].next(newer);
    expect(accepted).toBe(1);
    expect(s.editor.error()).toEqual(conflict);
    expect(s.writes).toHaveLength(2);
    expect(s.editor.dirty()).toBe(true);
  });
  it.each(['empty', '409', 'mismatch', 'missing', 'malformed'])(
    'blocks every stale save after %s, refreshes only the header and restores the original conflict code',
    (failure) => {
      const s = setup();
      s.submit();
      reject(s);
      const { editor, store, submit, headers, result, writes } = s;
      s.fail();
      switch (failure) {
        case 'empty':
          headers[0].complete();
          break;
        case '409':
          headers[0].error(new HttpErrorResponse({ status: 409, error: { retriable: true } }));
          break;
        case 'mismatch':
          headers[0].next({ ...newer, body: { ...header, accountId: 1 } });
          break;
        case 'missing':
          headers[0].next({ ...newer, etag: null });
          break;
        default:
          headers[0].error(new Error('Malformed header'));
      }
      expect(store.stale()).toBe(true);
      expect(store.refreshing()).toBe(false);
      expect(editor.dirty()).toBe(true);
      expect(editor.error()?.operationId).not.toBe(conflict.operationId);
      submit();
      expect(writes).toHaveLength(1);
      editor.save(refresh).subscribe(result);
      editor.save(refresh).subscribe(result);
      expect(headers).toHaveLength(2);
      expect(store.refreshing()).toBe(true);
      s.fail();
      headers[1].complete();
      expect(editor.error()).toEqual(problem);
      editor.save(refresh).subscribe(result);
      headers[2].next(newer);
      expect(store.stale()).toBe(false);
      expect(editor.error()).toEqual(conflict);
      expect(writes).toHaveLength(1);
      expect(result.mock.calls).toEqual([[false], [false], [false]]);
      submit();
      expect(s.post.mock.calls[1][0].etag).toBe(newer.etag);
    },
  );
  it.each(['view', 'notes', 'unit', 'terminal'])('clears the draft before leaving on lost %s', (reason) => {
    const s = setup();
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    s.submit();
    if (reason === 'view') s.grant(44, [32]);
    if (reason === 'notes') s.grant(44, [6]);
    if (reason === 'unit') s.grant(93);
    reject(s);
    if (reason === 'terminal') s.headers[0].error(new HttpErrorResponse({ status: 403, error: { retriable: false } }));
    else if (reason !== 'view') s.headers[0].next(newer);
    expect(s.headers).toHaveLength(reason === 'view' ? 0 : 1);
    expect(s.editor.dirty()).toBe(false);
    expect(s.editor.entry()).toBeNull();
    expect(s.store.context()).toBeNull();
    expect(s.editor.takeSaved(11748)).toBe(false);
    expect(nav).toHaveBeenCalledTimes(reason === 'terminal' ? 0 : 1);
    if (reason === 'unit') {
      expect(nav.mock.calls[0][0].toString()).toBe('/cases/account/respondent/11748/note/add/permission-denied');
      expect(nav.mock.calls[0][1]).toEqual({ info: { returnTab: 'authority' }, state: { returnTab: 'authority' } });
    } else if (reason !== 'terminal') expect(nav.mock.calls[0][0].toString()).toBe('/error/permission-denied');
  });
  it.each(['replace', 'close', 'destroy'])('cancels a read on %s and ignores a late response', (reason) => {
    const s = setup();
    s.submit();
    reject(s);
    if (reason === 'replace') {
      s.editor.begin(entry.accountId);
      s.editor.initialise({ status: 'ready', entry: { ...entry, recordType: 'applicant account' } });
    } else if (reason === 'close') s.editor.close();
    else TestBed.resetTestingModule();
    expect(s.headers[0].observed).toBe(false);
    s.headers[0].next(newer);
    expect(s.result).not.toHaveBeenCalled();
    if (reason === 'replace') expect(s.store.context()?.recordType).toBe('applicant account');
  });
});
