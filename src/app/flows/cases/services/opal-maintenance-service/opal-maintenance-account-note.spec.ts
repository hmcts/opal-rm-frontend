import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { accountNoteConflictInterceptor } from './interceptors/account-note-conflict.interceptor';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, toArray } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OpalMaintenanceService } from './opal-maintenance.service';

describe('Account note transport', () => {
  let http: HttpTestingController;
  let service: OpalMaintenanceService;
  const url = '/opal-maintenance-service/notes';
  const context = { accountId: 11748, businessUnitId: 9, etag: '"7"', recordType: 'respondent account' } as const;
  const attempt = () => ({ conflict: false, operationId: null });
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(OpalMaintenanceService);
  });
  afterEach(() => http.verify());

  it.each([
    ['respondent account', 11748, '   '],
    ['applicant account', 11749, '  A\nB  '],
    ['minor creditor account', 11751, '\t!£<> & ’'],
  ] as const)('posts only the immutable NT fields for %s', async (recordType, accountId, text) => {
    const result = firstValueFrom(service.addAccountNote({ ...context, recordType, accountId }, text, attempt()));
    const post = http.expectOne({ method: 'POST', url });
    const note = { record_type: recordType, record_id: String(accountId), note_type: 'NT', note_text: text };
    expect(post.request.body).toStrictEqual({ note });
    expect(post.request.headers.get('If-Match')).toBe('"7"');
    expect(post.request.headers.get('Business-Unit-Id')).toBe('9');
    const saved = {
      ...note,
      note_id: '81',
      posted_by: 'TEST',
      posted_by_name: 'Synthetic',
      posted_date: '2026-12-21T00:00:00Z',
    };
    post.flush(saved, { status: 201, statusText: 'Created' });
    expect(await result).toMatchObject({ status: 201, body: saved });
  });
  it.each([200, 204])('accepts a %i without a new account ETag', async (status) => {
    const result = firstValueFrom(service.addAccountNote(context, ' ', attempt()));
    http.expectOne(url).flush(null, { status, statusText: 'OK' });
    expect((await result).status).toBe(status);
  });
  it.each([0, -1, 0.1, Number.MAX_SAFE_INTEGER + 1])('rejects invalid identity or owner %i before sending', (id) => {
    for (const key of ['businessUnitId', 'accountId']) {
      expect(() => service.addAccountNote({ ...context, [key]: id }, ' ', attempt())).toThrow(
        'Invalid account note context',
      );
    }
  });
  it('rejects a blank version before sending', () => {
    expect(() => service.addAccountNote({ ...context, etag: ' \t' }, ' ', attempt())).toThrow(
      'Invalid account note context',
    );
  });
  it.each([0, 408, 503])('never retries an uncertain outcome (%i)', async (status) => {
    const result = firstValueFrom(service.addAccountNote(context, ' ', attempt()));
    const post = http.expectOne(url);
    if (status) post.flush({ retriable: true }, { status, statusText: 'Unavailable' });
    else post.error(new ProgressEvent('timeout'));
    await expect(result).rejects.toMatchObject({ status });
    http.expectNone(url);
  });
});

it('marks two independent requests without enabling retry or leaking the conflict', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([accountNoteConflictInterceptor, httpRetryInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const context = { accountId: 11, recordType: 'applicant account', etag: '"8"', businessUnitId: 3 } as const;
  const attempts = Array.from({ length: 2 }, () => ({ conflict: false, operationId: null }));
  const results = attempts.map((attempt) =>
    firstValueFrom(TestBed.inject(OpalMaintenanceService).addAccountNote(context, ' ', attempt).pipe(toArray())),
  );
  const [one, two] = http.match('/opal-maintenance-service/notes');
  one.flush({ operation_id: 'WRITE-1' }, { status: 409, statusText: 'Conflict' });
  two.flush({ retriable: true }, { status: 201, statusText: 'Created' });
  expect(await results[0]).toEqual([]);
  expect(await results[1]).toHaveLength(1);
  expect(attempts).toEqual([
    { conflict: true, operationId: 'WRITE-1' },
    { conflict: false, operationId: null },
  ]);
  http.verify();
});
