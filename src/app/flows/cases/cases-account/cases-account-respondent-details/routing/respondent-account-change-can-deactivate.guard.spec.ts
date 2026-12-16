import { DOCUMENT, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { firstValueFrom, type Observable, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RespondentAccountChangeStore } from '../stores/respondent-account-change.store';
import { respondentAccountChangeCanDeactivateGuard } from './respondent-account-change-can-deactivate.guard';

describe('Respondent Change departure protection', () => {
  it('does not discard dirty data if no native confirmation window is available', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: RespondentAccountChangeStore, useValue: { dirty: () => true, pending: () => false } },
        { provide: DOCUMENT, useValue: { defaultView: null } },
      ],
    });
    const result = TestBed.runInInjectionContext(() =>
      respondentAccountChangeCanDeactivateGuard(
        {},
        new ActivatedRouteSnapshot(),
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
    expect(result).toBe(false);
  });

  it.each([
    { phase: 'saved', dirty: false, discard: false, allowed: true },
    { phase: 'editing', dirty: true, discard: false, allowed: false },
    { phase: 'editing', dirty: true, discard: true, allowed: true },
    { phase: 'terminal', dirty: false, discard: false, allowed: false },
  ])('waits for Save and uses its settled result: $phase, discard $discard', async (outcome) => {
    const pending = signal(true);
    const dirty = signal(true);
    const phase = signal('editing');
    const settled = new Subject<boolean>();
    const confirm = vi.fn(() => outcome.discard);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: RespondentAccountChangeStore,
          useValue: { pending, dirty, phase, whenSaveSettled: () => settled },
        },
        { provide: DOCUMENT, useValue: { defaultView: { confirm } } },
      ],
    });
    const result = TestBed.runInInjectionContext(() =>
      respondentAccountChangeCanDeactivateGuard(
        {},
        new ActivatedRouteSnapshot(),
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    ) as Observable<boolean>;
    let answered = false;
    const decision = firstValueFrom(result).then((value) => {
      answered = true;
      return value;
    });
    await Promise.resolve();
    expect(answered).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
    pending.set(false);
    dirty.set(outcome.dirty);
    phase.set(outcome.phase);
    settled.next(false);
    expect(await decision).toBe(outcome.allowed);
    expect(confirm).toHaveBeenCalledTimes(outcome.dirty ? 1 : 0);
    expect(settled.observed).toBe(false);
  });
});
