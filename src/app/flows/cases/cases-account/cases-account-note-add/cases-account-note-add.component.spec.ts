import { HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { GuardsCheckStart, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routing as commonRouting } from '@hmcts/opal-frontend-common/pages';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { filter, firstValueFrom, of, Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { accountNoteAddCanDeactivateGuard } from '../routing/guards/account-note-add-can-deactivate.guard';
import type { AccountNoteConfig } from '../routing/interfaces/account-note-config.interface';
import type { AccountNoteHeader } from '../routing/interfaces/account-note-header.interface';
import { ACCOUNT_NOTE_CONFIG } from '../routing/resolvers/account-note-add.resolver';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import type { AccountDetailsRead } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import { AccountNoteAddStore } from '../stores/account-note-add.store';
import { CasesAccountComponent } from '../cases-account.component';
import { CasesAccountNoteAddComponent } from './cases-account-note-add.component';

describe('Account note editor with leave guard', () => {
  afterEach(() => vi.restoreAllMocks());
  const other = '/error/permission-denied';
  async function open() {
    const post = new Subject<HttpResponse<unknown>>();
    const write = vi.fn<OpalMaintenanceService['addAccountNote']>(() => post);
    const reads: Subject<AccountDetailsRead<AccountNoteHeader>>[] = [];
    const read = vi.fn(() => {
      const result = new Subject<AccountDetailsRead<AccountNoteHeader>>();
      reads.push(result);
      return result;
    });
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
    };
    const accountNoteAdd = { accountId: 11748, reads: () => of({ status: 'ready', entry }) };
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
        provideRouter([
          {
            path: 'edit',
            component: CasesAccountComponent,
            children: [
              {
                path: '',
                component: CasesAccountNoteAddComponent,
                canDeactivate: [accountNoteAddCanDeactivateGuard],
                data: { accountNoteAdd },
              },
            ],
          },
          commonRouting.find((r) => r.path === 'error/permission-denied')!,
        ]),
        AccountDetailsReadService,
        AccountNoteAddStore,
        { provide: ACCOUNT_NOTE_CONFIG, useValue: config },
        {
          provide: OpalMaintenanceService,
          useValue: { addAccountNote: write },
        },
      ],
    });
    const global = TestBed.inject(GlobalStore);
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.business_unit_users = [
      {
        ...user.business_unit_users[0],
        business_unit_id: 44,
        permissions: [6, 32].map((permission_id) => ({ permission_id, permission_name: 'Test' })),
      },
    ];
    global.setUserState(user);
    const harness = await RouterTestingHarness.create('/edit');
    const router = TestBed.inject(Router);
    const page = harness.routeNativeElement!;
    const field = page.querySelector('textarea')!;
    const store = TestBed.inject(AccountNoteAddStore);
    const confirm = vi.spyOn(globalThis, 'confirm').mockReturnValue(false);
    const draw = () => {
      harness.detectChanges();
      TestBed.tick();
    };
    const save = () => {
      page.querySelector('form')!.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
      draw();
    };
    function conflict() {
      global.setBannerError({
        ...GLOBAL_ERROR_STATE,
        error: true,
        title: 'Conflict',
        message: 'Check the refreshed account.',
        operationId: 'WRITE-1',
      });
      post.complete();
      draw();
    }
    const unload = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(unload()).toBe(false);
    field.value = '  \n ';
    field.dispatchEvent(new Event('input'));
    draw();
    expect(store.dirty()).toBe(true);
    expect(unload()).toBe(true);
    save();
    save();
    expect(write).toHaveBeenCalledOnce();
    expect(store.pending()).toBe(true);
    expect(page.querySelector('output')?.textContent).toContain('Saving note');
    expect(page.querySelector('form')?.hasAttribute('inert')).toBe(true);
    const recover = () => {
      reads.at(-1)!.next({ body: { ...header, accountNumber: 'UPDATED' }, etag: '"8"' });
      draw();
    };
    const depart = async () => {
      const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
      const navigation = router.navigateByUrl(other);
      await checking;
      return { navigation };
    };
    return {
      harness,
      confirm,
      router,
      draw,
      page,
      field,
      post,
      conflict,
      recover,
      unload,
      depart,
      store,
      reads,
      write,
      global,
      save,
    };
  }
  it.each(['success', 'failed', 'conflict'])(
    'waits for the POST before deciding a pending departure on %s',
    async (outcome) => {
      const s = await open();
      const { navigation } = await s.depart();
      expect(s.confirm).not.toHaveBeenCalled();
      if (outcome === 'success') s.post.next(new HttpResponse({ status: 201 }));
      if (outcome === 'conflict') s.conflict();
      else s.post.complete();
      expect(await navigation).toBe(outcome === 'success');
      s.draw();
      if (outcome === 'success') {
        expect(s.unload()).toBe(false);
        expect(s.confirm).not.toHaveBeenCalled();
        expect(s.router.url).toBe(other);
        expect(s.store.takeSaved(11748)).toBe(false);
      } else {
        expect(s.confirm).toHaveBeenCalledOnce();
        expect(s.router.url).toBe('/edit');
        expect(s.page.querySelector('textarea')).toBe(s.field);
        expect(s.field.value).toBe('  \n ');
        expect(s.store.dirty()).toBe(true);
        if (outcome === 'conflict') s.recover();
        expect(s.page.querySelector('#account-note-error')).not.toBeNull();
      }
    },
  );
  it.each([false, true])('honours a departure during recovery (leave %s)', async (leave) => {
    const s = await open();
    s.conflict();
    expect(s.store.pending()).toBe(false);
    expect(s.page.querySelector('output')?.textContent).toContain('Refreshing account details');
    expect(s.unload()).toBe(true);
    s.confirm.mockReturnValue(leave);
    expect(await s.router.navigateByUrl(other)).toBe(leave);
    expect(s.confirm).toHaveBeenCalledOnce();
    expect(s.reads[0].observed).toBe(!leave);
    s.recover();
    if (leave) {
      expect(s.store.entry()).toBeNull();
      expect(s.unload()).toBe(false);
    } else {
      expect(s.page.textContent).toContain('UPDATED');
      expect(s.page.querySelector('textarea')).toBe(s.field);
    }
  });
  it('retains the draft and focus through failed recovery, a repeated Refresh and another admission', async () => {
    const s = await open();
    const heading = vi.spyOn(s.page.querySelector('h1')!, 'focus');
    s.field.focus();
    s.conflict();
    s.global.setBannerError({
      ...GLOBAL_ERROR_STATE,
      error: true,
      operationId: 'READ-2',
      title: 'Read failed',
      message: 'Try again',
    });
    s.reads[0].complete();
    s.draw();
    expect(document.activeElement?.id).toBe('account-note-error');
    expect(document.activeElement?.textContent).toContain('READ-2');
    s.save();
    expect(document.activeElement?.id).toBe('account-note-freshness-warning');
    const link = s.page.querySelector<HTMLAnchorElement>('#account-note-refresh')!;
    link.focus();
    link.click();
    s.draw();
    link.click();
    link.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }));
    expect(s.reads).toHaveLength(2);
    expect(link.getAttribute('aria-disabled')).toBe('true');
    s.reads[1].complete();
    s.draw();
    expect(document.activeElement).toBe(link);
    link.click();
    s.draw();
    s.recover();
    expect(s.page.querySelector('#account-note-refresh')).toBeNull();
    expect(s.page.querySelector('#account-note-error')?.textContent).toContain('WRITE-1');
    expect(s.page.querySelector('textarea')).toBe(s.field);
    expect(s.field.value).toBe('  \n ');
    expect(heading).not.toHaveBeenCalled();
    expect(s.write).toHaveBeenCalledOnce();
  });
  it('respects focus moved outside the form before recovery finishes', async () => {
    const s = await open();
    s.conflict();
    const outside = document.createElement('button');
    document.body.append(outside);
    try {
      outside.focus();
      s.recover();
      expect(document.activeElement).toBe(outside);
      expect(s.page.textContent).toContain('Check the refreshed account.');
    } finally {
      outside.remove();
    }
  });
});
