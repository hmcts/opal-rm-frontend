import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { RespondentAccountChangeStore } from '../stores/respondent-account-change.store';
import { respondentAccountChangeCanDeactivateGuard } from './respondent-account-change-can-deactivate.guard';

describe('Respondent Change departure protection', () => {
  it('does not discard dirty data if no native confirmation window is available', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: RespondentAccountChangeStore, useValue: { dirty: () => true } },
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
});
