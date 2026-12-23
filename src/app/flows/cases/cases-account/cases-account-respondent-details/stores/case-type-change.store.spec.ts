import { HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, Subject, type Observable } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { CaseTypeChangeStore } from './case-type-change.store';

describe('Case type save', () => {
  const entry = { header, etag: '"7"' };
  function edit() {
    const response = new Subject<HttpResponse<unknown>>();
    const write = vi.fn((): Observable<HttpResponse<unknown>> => response);
    TestBed.configureTestingModule({
      providers: [
        CaseTypeChangeStore,
        { provide: OpalMaintenanceService, useValue: { patchRespondentAccountCaseInformation: write } },
        { provide: AccountDetailsReadService, useValue: { takeSharedError: () => ({ title: 'Failed' }) } },
      ],
    });
    const store = TestBed.inject(CaseTypeChangeStore);
    store.begin(header.respondentAccountId);
    store.initialise({ status: 'ready', entry });
    store.setDirty(true);
    return { store, write, response };
  }

  it('locks one write to the admitted version and consumes a receipt only once', async () => {
    const { store, write, response } = edit();
    const saving = firstValueFrom(store.save('REMO Out'));
    expect(store.pending()).toBe(true);
    expect(await firstValueFrom(store.save('REMO In'))).toBe(false);
    expect(write).toHaveBeenCalledExactlyOnceWith(header, { case_type: 'REMO Out' }, '"7"');
    response.next(new HttpResponse({ status: 204 }));
    expect(await saving).toBe(true);
    expect(store.dirty()).toBe(false);
    store.close(true);
    expect(store.takeSaved(header.respondentAccountId)).toBe(true);
    expect(store.takeSaved(header.respondentAccountId)).toBe(false);
  });

  it('preserves edits on empty completion and never replays a receipt on another account', async () => {
    const { store, write, response } = edit();
    const saving = firstValueFrom(store.save('REMO Out'));
    response.complete();
    expect(await saving).toBe(false);
    expect(store.dirty()).toBe(true);
    expect(store.pending()).toBe(false);
    expect(store.error()?.title).toBe('Failed');
    write.mockImplementationOnce(() => of(new HttpResponse({ status: 200 })));
    expect(await firstValueFrom(store.save('REMO Out'))).toBe(true);
    expect(store.takeSaved(header.respondentAccountId + 1)).toBe(false);
    expect(store.takeSaved(header.respondentAccountId)).toBe(false);
  });

  it('rejects a forged selection at the mapping boundary', async () => {
    const { store, write } = edit();
    expect(await firstValueFrom(store.save('Unknown' as never))).toBe(false);
    expect(write).not.toHaveBeenCalled();
  });
});
