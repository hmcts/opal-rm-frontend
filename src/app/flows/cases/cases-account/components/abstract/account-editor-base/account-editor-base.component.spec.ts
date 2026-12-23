import { Component, inject, InjectionToken, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AccountEditorBaseComponent } from './account-editor-base.component';

const destination = new InjectionToken<string | undefined>('Return tab');
const state = {
  entry: signal(null),
  dirty: signal(false),
  pending: signal(false),
  error: signal(null),
  phase: signal<'editing'>('editing'),
  begin: vi.fn(),
  initialise: vi.fn(),
  close: vi.fn(),
  save: vi.fn(),
  whenSaveSettled: vi.fn(),
  setDirty: vi.fn(),
  takeSaved: vi.fn(),
};

@Component({ template: '' })
class EditorHost extends AccountEditorBaseComponent<unknown, never> {
  constructor() {
    super(state, {
      accountRoute: '/cases/account/respondent',
      dataKey: 'edit',
      returnTab: inject(destination),
      navigationInfo: { restoreAccountFocus: true },
      alertId: 'error',
      sectionTarget: () => 'h1',
    });
  }
  get href() {
    return this.returnPath;
  }
  goBack() {
    return this.returnToAccount();
  }
}

describe('Editor return destinations', () => {
  it.each([undefined, 'authority', 'respondent', 'applicant', 'creditor'])(
    'keeps the href and navigation in sync for %s after route reuse',
    async (tab) => {
      const load = (accountId: number) => ({ edit: { accountId, reads: () => of({ status: 'ready', entry: {} }) } });
      const data = new BehaviorSubject(load(1));
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          { provide: destination, useValue: tab },
          { provide: ActivatedRoute, useValue: { data, fragment: of(null), snapshot: { fragment: null } } },
        ],
      });
      const router = TestBed.inject(Router);
      const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      const fixture = TestBed.createComponent(EditorHost);
      const editor = fixture.componentInstance;
      const suffix = tab ? '#' + tab : '';
      expect(editor.href).toBe('/cases/account/respondent/1/details' + suffix);
      data.next(load(2));
      expect(editor.href).toBe('/cases/account/respondent/2/details' + suffix);
      await editor.goBack();
      expect(navigate).toHaveBeenCalledWith(editor.href, { info: { restoreAccountFocus: true } });
    },
  );
});
