import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { firstValueFrom, type Observable, Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RespondentAccountChangeStore } from '../../cases-account-respondent-details/stores/respondent-account-change.store';
import { respondentAccountChangeCanDeactivateGuard } from './respondent-account-change-can-deactivate.guard';

describe('Respondent Change departure protection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([true, false])('only allows clean departures without a native confirmation window (dirty: %s)', (dirty) => {
    vi.stubGlobal('confirm', undefined);
    TestBed.configureTestingModule({
      providers: [{ provide: RespondentAccountChangeStore, useValue: { dirty: () => dirty, pending: () => false } }],
    });
    const result = TestBed.runInInjectionContext(() =>
      respondentAccountChangeCanDeactivateGuard(
        {},
        new ActivatedRouteSnapshot(),
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
    expect(result).toBe(!dirty);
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
    const confirm = vi.spyOn(globalThis, 'confirm').mockReturnValue(outcome.discard);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: RespondentAccountChangeStore,
          useValue: { pending, dirty, phase, whenSaveSettled: () => settled },
        },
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
    if (outcome.dirty) {
      expect(confirm).toHaveBeenCalledWith(
        'WARNING: Are you sure you want to leave this page? Any information you entered will be lost.',
      );
    }
    expect(settled.observed).toBe(false);
  });
});
