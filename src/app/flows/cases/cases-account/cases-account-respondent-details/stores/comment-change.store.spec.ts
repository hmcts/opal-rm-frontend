import { HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { EMPTY, firstValueFrom, of } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { CommentChangeStore } from './comment-change.store';

it.each(['', 'First line\nSecond line'])('keeps the summary version on a manual retry for %j', async (text) => {
  const patch = vi
    .fn()
    .mockReturnValueOnce(EMPTY)
    .mockReturnValueOnce(of(new HttpResponse({ status: 200 })));
  TestBed.configureTestingModule({
    providers: [
      CommentChangeStore,
      { provide: OpalMaintenanceService, useValue: { patchRespondentAccountCaseInformation: patch } },
      { provide: AccountDetailsReadService, useValue: { takeSharedError: () => ({ title: 'Failed' }) } },
    ],
  });
  const store = TestBed.inject(CommentChangeStore);
  store.begin(header.respondentAccountId);
  store.initialise({ status: 'ready', entry: { header, etag: '"7"', original: 'Original' } });
  store.setDirty(true);
  expect(await firstValueFrom(store.save(text))).toBe(false);
  expect(store.dirty()).toBe(true);
  expect(store.pending()).toBe(false);
  expect(store.takeSaved(header.respondentAccountId)).toBe(false);
  expect(await firstValueFrom(store.save(text))).toBe(true);
  const request = [header, { account_comment: text }, '"7"'];
  expect(patch.mock.calls).toEqual([request, request]);
  expect(store.takeSaved(header.respondentAccountId)).toBe(true);
  expect(store.takeSaved(header.respondentAccountId)).toBe(false);
});
