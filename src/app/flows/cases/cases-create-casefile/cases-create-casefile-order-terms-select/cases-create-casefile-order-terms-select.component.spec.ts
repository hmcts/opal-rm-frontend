import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { IOpalMaintenanceResultReferenceDataResponse } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-result-reference-data-response.interface';
import { OPAL_MAINTENANCE_RESULTS_MOCK } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-results.mock';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { CasesCreateCasefileStore } from '../stores/cases-create-casefile.store';
import { CasesCreateCasefileOrderTermsLoadService } from './services/cases-create-casefile-order-terms-load.service';
import { CasesCreateCasefileOrderTermsSelectComponent } from './cases-create-casefile-order-terms-select.component';

async function setup(pending = false, savedId: string | null = null) {
  const response = new Subject<IOpalMaintenanceResultReferenceDataResponse>();
  const owner = new CasesCreateCasefileOrderTermsLoadService({
    getResults: () => (pending ? response : of(structuredClone(OPAL_MAINTENANCE_RESULTS_MOCK))),
  });
  owner.load();
  await TestBed.configureTestingModule({
    imports: [CasesCreateCasefileOrderTermsSelectComponent],
    providers: [
      provideRouter([]),
      CasesCreateCasefileStore,
      { provide: ActivatedRoute, useValue: { snapshot: { data: { orderTerms: owner } } } },
    ],
  }).compileComponents();
  const store = TestBed.inject(CasesCreateCasefileStore);
  store.setPendingOrderTermResultId(savedId);
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(CasesCreateCasefileOrderTermsSelectComponent);
  return { fixture, component: fixture.componentInstance, owner, store, navigate, response };
}

describe('Order term selection parent boundary', () => {
  it('saves an ID without changing completion and requests the actual input URL', async () => {
    const { component, store, navigate } = await setup();
    const statuses = { ...store.taskStatuses() };
    component.handleUnsavedChanges(true);
    component.handleFormSubmit({
      formData: { create_casefile_order_terms_select_result_id: 'MAT' },
      nestedFlow: false,
    });
    expect(store.pendingOrderTermResultId()).toBe('MAT');
    expect(store.taskStatuses()).toEqual(statuses);
    expect(store.unsavedChanges()).toBe(false);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/cases/create-casefile/order-terms/add/MAT'], {});
  });

  it.each([null, 'OTHER'])('rejects forged or missing ID %s at the parent boundary', async (id) => {
    const { component, store, navigate } = await setup();
    component.handleFormSubmit({ formData: { create_casefile_order_terms_select_result_id: id }, nestedFlow: false });
    expect(store.pendingOrderTermResultId()).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not submit while loading even if the submitted ID looks valid', async () => {
    const { component, store, navigate } = await setup(true);
    component.handleFormSubmit({
      formData: { create_casefile_order_terms_select_result_id: 'MAT' },
      nestedFlow: false,
    });
    expect(store.pendingOrderTermResultId()).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  function setupResults() {
    TestBed.configureTestingModule({
      imports: [CasesCreateCasefileOrderTermsSelectComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        CasesCreateCasefileStore,
      ],
    });
    const service = TestBed.inject(OpalMaintenanceService);
    const http = TestBed.inject(HttpTestingController);
    const url = '/opal-maintenance-service/results?order_term=true&active=true';
    function visit() {
      const owner = new CasesCreateCasefileOrderTermsLoadService(service);
      TestBed.inject(ActivatedRoute).snapshot.data = { orderTerms: owner };
      owner.load();
      const fixture = TestBed.createComponent(CasesCreateCasefileOrderTermsSelectComponent);
      const page: HTMLElement = fixture.nativeElement;
      fixture.detectChanges();
      return { owner, fixture, page };
    }
    return { service, http, url, visit };
  }

  it('recovers from blank Results on re-entry and reuses the corrected options in provider order', () => {
    const { http, url, visit } = setupResults();
    const first = visit();
    http.expectOne({ method: 'GET', url }).flush({ count: 1, refData: [{ result_id: '', result_title: '' }] });
    first.fixture.detectChanges();
    expect(first.owner.state().status).toBe('error');
    expect(first.page.querySelector('select')?.disabled).toBe(true);
    expect(first.page.querySelectorAll('option')).toHaveLength(1);
    expect(first.page.querySelector('#create_casefile_order_terms_retry')).not.toBeNull();
    first.fixture.destroy();

    const corrected = visit();
    http.expectOne({ method: 'GET', url }).flush({
      count: 2,
      refData: [
        { result_id: 'MAT', result_title: 'Maintenance' },
        { result_id: 'ABC', result_title: 'Another order' },
      ],
    });
    corrected.fixture.detectChanges();
    const options = (page: HTMLElement) => Array.from(page.querySelectorAll('option'), (option) => option.textContent);
    const expected = ['Select an order', 'MAT - Maintenance', 'ABC - Another order'];
    expect(options(corrected.page)).toEqual(expected);
    expect(corrected.page.querySelector('select')?.disabled).toBe(false);
    expect(corrected.page.querySelector('#create_casefile_order_terms_retry')).toBeNull();
    corrected.fixture.destroy();

    const reopened = visit();
    http.expectNone(url);
    expect(options(reopened.page)).toEqual(expected);
    http.verify();
  });

  it('shows only usable options from a mixed Results list', () => {
    const { http, url, visit } = setupResults();
    const { fixture, page } = visit();
    http.expectOne(url).flush({
      count: 3,
      refData: [null, { result_id: 'MAT', result_title: 'Maintenance' }, { result_id: 'BAD', result_title: ' ' }],
    });
    fixture.detectChanges();
    expect(Array.from(page.querySelectorAll('option'), (option) => option.textContent)).toEqual([
      'Select an order',
      'MAT - Maintenance',
    ]);
    http.verify();
  });

  it('forces a fresh Results GET when Retry is clicked after another caller populated the cache', () => {
    const { service, http, url, visit } = setupResults();
    const { fixture, page } = visit();
    http.expectOne(url).flush(null, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();

    service.getResults({ order_term: true, active: true }).subscribe();
    http.expectOne(url).flush(OPAL_MAINTENANCE_RESULTS_MOCK);
    page.querySelector<HTMLButtonElement>('#create_casefile_order_terms_retry')!.click();
    http
      .expectOne({ method: 'GET', url })
      .flush({ count: 1, refData: [{ result_id: 'MAT', result_title: 'Updated' }] });
    fixture.detectChanges();
    expect(page.querySelector('option[value="MAT"]')?.textContent).toContain('Updated');
    http.verify();
  });

  it('retains the saved ID on failure', async () => {
    const { fixture, owner, store, response } = await setup(true, 'MAT');
    fixture.detectChanges();
    response.error(new Error('Synthetic failure'));
    await fixture.whenStable();
    expect(store.pendingOrderTermResultId()).toBe('MAT');
    owner.dispose();
  });

  it('clears a saved ID removed by a successful response', async () => {
    const { fixture, store } = await setup(false, 'OTHER');
    fixture.detectChanges();
    expect(store.pendingOrderTermResultId()).toBeNull();
  });

  it('retains a saved ID that remains in a successful response', async () => {
    const { fixture, store } = await setup(false, 'MAT');
    fixture.detectChanges();
    expect(store.pendingOrderTermResultId()).toBe('MAT');
  });

  it('leaves a changed choice intact until the navigation guard decides', async () => {
    const { component, owner, navigate, store } = await setup(false, 'MAT');
    const dispose = vi.spyOn(owner, 'dispose');
    component.handleUnsavedChanges(true);
    component.handleCancel();
    expect(navigate).toHaveBeenCalledWith(['/cases/create-casefile/order-terms/summary'], {});
    expect(store.pendingOrderTermResultId()).toBe('MAT');
    expect(store.unsavedChanges()).toBe(true);
    expect(dispose).not.toHaveBeenCalled();
  });

  it('disposes its load when the routed component is destroyed', async () => {
    const { fixture, owner, store } = await setup(true);
    const dispose = vi.spyOn(owner, 'dispose');
    fixture.destroy();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(store.unsavedChanges()).toBe(false);
  });
});
