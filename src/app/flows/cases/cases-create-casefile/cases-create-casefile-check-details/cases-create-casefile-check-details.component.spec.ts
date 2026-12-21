import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import type { CasesDraftCasefileDecision } from '../../cases-draft/types/cases-draft-casefile-decision.type';
import {
  NavigationCancel,
  NavigationCancellationCode,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  type Event as RouterEvent,
} from '@angular/router';
import { By } from '@angular/platform-browser';
import { CasesDraftCasefileDecisionComponent } from '../../cases-draft/components/cases-draft-casefile-decision/cases-draft-casefile-decision.component';
import { defaultCasesDraftNavigation } from '../../cases-draft/utils/cases-draft-navigation';
import type { ICasesDraftNavigation } from '../../cases-draft/interfaces/cases-draft-navigation.interface';
import { createPersistedCasefileResolved } from '../../cases-draft/mocks/cases-draft-casefile-resolved.mock';
import { MINOR_CREDITOR_DETAILS_MOCK } from '../cases-create-casefile-minor-creditor-details/mocks/cases-create-casefile-minor-creditor.mock';
import { CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS } from '../cases-create-casefile-applicant-organisation/mocks/cases-create-casefile-applicant-organisation.mock';
import { CASES_CREATE_CASEFILE_STATE } from '../constants/cases-create-casefile-state.constant';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { UtilsService } from '@hmcts/opal-frontend-common/services/utils-service';
import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { BehaviorSubject, EMPTY, of, Subject, throwError } from 'rxjs';
import { signal } from '@angular/core';
import type { Data } from '@angular/router';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { CasesDraftCasefileStore } from '../../cases-draft/stores/cases-draft-casefile.store';
import { CasesDraftNavigationService } from '../../cases-draft/services/cases-draft-navigation.service';
import { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import { CasesCreateCasefileReviewNavigationService } from '../services/cases-create-casefile-review-navigation.service';
import { ActivatedRoute } from '@angular/router';
import { getState, patchState, type WritableStateSource } from '@ngrx/signals';
import type { ICasesCreateCasefileState } from '../interfaces/cases-create-casefile-state.interface';
import { createCasesCreateCasefileReviewState } from '../mocks/cases-create-casefile-review-state.mock';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CASES_CREATE_CASEFILE_CASE_TYPES } from '../constants/cases-create-casefile-case-types.constant';
import { CASES_CREATE_CASEFILE_TASK_STATUSES } from '../constants/cases-create-casefile-task-statuses.constant';
import { CasesCreateCasefileStore } from '../stores/cases-create-casefile.store';
import { CasesCreateCasefileCheckDetailsComponent } from './cases-create-casefile-check-details.component';

describe('CasesCreateCasefileCheckDetailsComponent', () => {
  let fixture: ComponentFixture<CasesCreateCasefileCheckDetailsComponent>;
  let store: InstanceType<typeof CasesCreateCasefileStore>;
  const maintenance = {
    patchDraftCasefile: vi.fn(),
    createDraftCasefile: vi.fn(),
    getMajorCreditors: vi.fn(),
    replaceDraftCasefile: vi.fn(),
    getDraftCasefile: vi.fn(),
    getCountries: vi.fn(),
    getMaintenanceApplications: vi.fn(),
    getResults: vi.fn(),
  };
  const router = { navigateByUrl: vi.fn().mockResolvedValue(true), events: new Subject<RouterEvent>() };
  let routeData: BehaviorSubject<Data>;
  const userState = signal({
    ...structuredClone(OPAL_USER_STATE_MOCK),
    user_id: 10606,
    status: 'active' as const,
    business_unit_users: [
      {
        business_unit_id: 44,
        business_unit_user_id: 'BUU-CHECKER',
        permissions: [
          { permission_id: 21, permission_name: 'Create' },
          { permission_id: 22, permission_name: 'Review' },
        ],
      },
    ],
  });
  const authenticated = signal(true);
  const featureFlags = signal<Record<string, boolean>>({ 'release-1c-rm-create-case-files': true });
  const selection = signal<ICasesDraftNavigation>(defaultCasesDraftNavigation('to-review', 'checker'));
  const draftNavigation = {
    recordCheckerDecision: vi.fn().mockReturnValue(true),
    clearCheckerDecision: vi.fn(),
    setSelection: vi.fn().mockImplementation((value: ICasesDraftNavigation) => selection.set(value)),
    selection,
    amendmentReturnUrl: vi.fn().mockReturnValue('/cases/draft/create-and-manage/tabs#rejected'),
    recordAllRejectedResubmission: vi.fn().mockReturnValue(true),
    clearAllRejectedSuccess: vi.fn(),
    deleteCasefileUrl: vi.fn().mockImplementation((id: number) => `/cases/draft/check-and-validate/delete/${id}`),
    dashboardUrl: vi
      .fn()
      .mockImplementation((value: ICasesDraftNavigation) => `/cases/draft/check-and-validate/tabs#${value.tab}`),
    persistedDashboardUrl: vi
      .fn()
      .mockImplementation((mode: 'inputter' | 'checker') =>
        mode === 'checker'
          ? '/cases/draft/check-and-validate/tabs#to-review'
          : '/cases/draft/create-and-manage/tabs#in-review',
      ),
    contextForPlaceholder: vi.fn().mockReturnValue(null),
    returnFromPlaceholder: vi.fn().mockResolvedValue(true),
  };
  const persisted = createPersistedCasefileResolved;
  beforeEach(async () => {
    router.navigateByUrl.mockReset().mockResolvedValue(true);
    router.events = new Subject<RouterEvent>();
    maintenance.patchDraftCasefile.mockReset();
    draftNavigation.recordCheckerDecision.mockReset().mockReturnValue(true);
    draftNavigation.clearCheckerDecision.mockClear();
    draftNavigation.setSelection.mockReset().mockImplementation((value: ICasesDraftNavigation) => selection.set(value));

    authenticated.set(true);
    featureFlags.set({ 'release-1c-rm-create-case-files': true });
    userState.set({
      ...structuredClone(OPAL_USER_STATE_MOCK),
      user_id: 10606,
      status: 'active',
      business_unit_users: [
        {
          business_unit_id: 44,
          business_unit_user_id: 'BUU-CHECKER',
          permissions: [
            { permission_id: 21, permission_name: 'Create' },
            { permission_id: 22, permission_name: 'Review' },
          ],
        },
      ],
    });
    selection.set(defaultCasesDraftNavigation('to-review', 'checker'));
    draftNavigation.amendmentReturnUrl.mockReset().mockReturnValue('/cases/draft/create-and-manage/tabs#rejected');
    draftNavigation.recordAllRejectedResubmission.mockReset().mockReturnValue(true);
    draftNavigation.clearAllRejectedSuccess.mockClear();
    draftNavigation.deleteCasefileUrl.mockClear();
    draftNavigation.dashboardUrl.mockClear();
    draftNavigation.persistedDashboardUrl.mockClear();
    draftNavigation.contextForPlaceholder.mockReturnValue(null);
    draftNavigation.returnFromPlaceholder.mockReset().mockResolvedValue(true);
    routeData = new BehaviorSubject<Data>({ casefileIntent: 'create' });
    maintenance.createDraftCasefile
      .mockReset()
      .mockReturnValue(
        of(new HttpResponse({ status: 201, body: { draft_casefile_id: 123, casefile_status: 'SUBMITTED' } })),
      );
    maintenance.replaceDraftCasefile.mockReset();
    maintenance.getDraftCasefile.mockReset();
    maintenance.getCountries.mockReset();
    maintenance.getMaintenanceApplications.mockReset();
    maintenance.getResults.mockReset();
    maintenance.getMajorCreditors.mockReset().mockReturnValue(of({ refData: [] }));
    await TestBed.configureTestingModule({
      imports: [CasesCreateCasefileCheckDetailsComponent],
      providers: [
        { provide: Router, useValue: router },
        CasesCreateCasefileStore,
        CasesDraftCasefileStore,
        { provide: CasesDraftNavigationService, useValue: draftNavigation },
        {
          provide: GlobalStore,
          useValue: Object.assign(new GlobalStore(), { userState, authenticated, featureFlags }),
        },
        { provide: OpalMaintenanceService, useValue: maintenance },
        {
          provide: ActivatedRoute,
          useValue: {
            data: routeData,
            snapshot: {
              data: {
                casefileIntent: 'create',
                countries: {
                  refData: [{ country_id: 1, cjs_code: 101, country_name: 'United Kingdom', active: true }],
                },
                applications: {
                  refData: [
                    {
                      application_id: 901,
                      application_code: 'TEST',
                      application_title: 'Synthetic application',
                      active: true,
                    },
                  ],
                },
              },
            },
          },
        },
      ],
    }).compileComponents();
    routeData.next(TestBed.inject(ActivatedRoute).snapshot.data);
    vi.spyOn(TestBed.inject(UtilsService), 'scrollToTop').mockImplementation(() => {});
    store = TestBed.inject(CasesCreateCasefileStore);
    store.setCaseTypeSelection({ caseType: CASES_CREATE_CASEFILE_CASE_TYPES.REMO_OUT });
    store.setTaskStatus('respondent', CASES_CREATE_CASEFILE_TASK_STATUSES.PROVIDED);
    fixture = TestBed.createComponent(CasesCreateCasefileCheckDetailsComponent);
  });

  const loadReview = (resolved = persisted()) => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = resolved.intent;
    routeData.next({ draftCasefile: resolved });
  };
  const decisionForm = (): CasesDraftCasefileDecisionComponent =>
    fixture.debugElement.query(By.directive(CasesDraftCasefileDecisionComponent))?.componentInstance;

  it.each(['inputter-view', 'checker-view', 'checker-review'] as const)(
    'heads the saved %s with the respondent title and full name, preserving casing',
    (intent) => {
      const draft = persisted().draft;
      Object.assign(draft.casefile.respondent_account.respondent.party_details.individual_details!, {
        title: 'Dr',
        forenames: 'Synthetic Second',
        surname: 'McExample',
      });
      loadReview(persisted({ draft, intent, mode: intent === 'checker-review' ? 'review' : 'view' }));
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('h1#review-heading')?.textContent).toBe(
        'Dr Synthetic Second McExample',
      );
    },
  );

  it.each([
    { title: undefined, forenames: 'Synthetic Second', heading: 'Synthetic Second McExample' },
    { title: 'Dr', forenames: '', heading: 'Dr McExample' },
    { title: undefined, forenames: undefined, heading: 'McExample' },
  ])('omits absent optional respondent names from the saved heading: $heading', ({ title, forenames, heading }) => {
    const draft = persisted().draft;
    Object.assign(draft.casefile.respondent_account.respondent.party_details.individual_details!, {
      title,
      forenames,
      surname: 'McExample',
    });
    loadReview(persisted({ draft }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1#review-heading')?.textContent).toBe(heading);
  });

  it('updates the respondent heading when another saved draft replaces the resolved draft', () => {
    loadReview();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1#review-heading')?.textContent).toBe('Synthetic Respondent');

    const secondDraft = persisted().draft;
    secondDraft.draft_casefile_id = 18;
    Object.assign(secondDraft.casefile.respondent_account.respondent.party_details.individual_details!, {
      title: 'Ms',
      forenames: 'Second',
      surname: 'deExample',
    });
    loadReview(persisted({ draft: secondDraft }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1#review-heading')?.textContent).toBe('Ms Second deExample');
  });

  it('renders HTML-like respondent names as text in the saved heading', () => {
    const draft = persisted().draft;
    Object.assign(draft.casefile.respondent_account.respondent.party_details.individual_details!, {
      forenames: '<b>Synthetic</b>',
      surname: '<em>Respondent</em>',
    });
    loadReview(persisted({ draft }));
    fixture.detectChanges();
    const heading: HTMLHeadingElement = fixture.nativeElement.querySelector('h1#review-heading');
    expect(heading.textContent).toBe('<b>Synthetic</b> <em>Respondent</em>');
    expect(heading.querySelector('b, em')).toBeNull();
  });

  it.each(['inputter-view', 'checker-view', 'checker-review'] as const)(
    'places saved status and history above the case details in %s',
    (intent) => {
      loadReview(persisted({ intent, mode: intent === 'checker-review' ? 'review' : 'view' }));
      fixture.detectChanges();
      const page: HTMLElement = fixture.nativeElement;
      const heading = page.querySelector('#review-heading')!;
      const status = page.querySelector('#create_casefile_review_status')!;
      const history = page.querySelector('.moj-timeline')!;
      const firstDetails = page.querySelector('#review-caseType')!;
      expect(heading.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(status.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(history.compareDocumentPosition(firstDetails) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      if (intent === 'checker-review') {
        const sections = page.querySelectorAll('app-cases-create-casefile-review-section');
        const decision = page.querySelector('app-cases-draft-casefile-decision')!;
        expect(
          sections[sections.length - 1].compareDocumentPosition(decision) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
    },
  );

  it('navigates an eligible review Delete action without changing saved or creation state', async () => {
    loadReview();
    fixture.detectChanges();
    const saved = structuredClone(getState(TestBed.inject(CasesDraftCasefileStore)));
    const creation = structuredClone(getState(store));
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a#create_casefile_review_delete');
    expect(link).not.toBeNull();
    expect(link.getAttribute('href')).toBe('/cases/draft/check-and-validate/delete/' + saved.draft!.draft_casefile_id);
    expect(link.classList.contains('govuk-link')).toBe(true);
    expect(link.textContent.trim()).toBe('Delete case');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(router.navigateByUrl).toHaveBeenCalledExactlyOnceWith(
      '/cases/draft/check-and-validate/delete/' + saved.draft!.draft_casefile_id,
    );
    expect(draftNavigation.deleteCasefileUrl).toHaveBeenCalledExactlyOnceWith(saved.draft!.draft_casefile_id);
    expect(getState(TestBed.inject(CasesDraftCasefileStore))).toEqual(saved);
    expect(getState(store)).toEqual(creation);
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
  });

  it.each([{ button: 1 }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }])(
    'preserves native Delete link behaviour for %j',
    (options) => {
      loadReview();
      fixture.detectChanges();
      const click = new MouseEvent('click', { ...options, cancelable: true });
      fixture.debugElement.query(By.css('#create_casefile_review_delete')).triggerEventHandler('click', click);
      expect(click.defaultPrevented).toBe(false);
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    },
  );

  it.each([
    'create',
    'inputter-view',
    'checker-view',
    'own submission',
    'published',
    'permission',
    'authentication',
    'release',
    'identity',
    'missing draft',
  ])('blocks Delete rendering and direct invocation for %s', async (condition) => {
    const result = persisted();
    if (condition === 'inputter-view' || condition === 'checker-view') result.intent = condition;
    if (condition === 'own submission') result.draft.submitted_by = 'BUU-CHECKER';
    if (condition === 'published') result.draft.casefile_status = 'PUBLISHED';
    if (condition !== 'create') loadReview(result);
    if (condition === 'permission')
      userState.set({
        ...userState(),
        business_unit_users: [
          { ...userState().business_unit_users[0], permissions: [{ permission_id: 21, permission_name: 'Create' }] },
        ],
      });
    if (condition === 'authentication') authenticated.set(false);
    if (condition === 'release') featureFlags.set({});
    if (condition === 'identity') userState.set({ ...userState(), user_id: 99 });
    if (condition === 'missing draft') TestBed.inject(CasesDraftCasefileStore).resetStore();
    await fixture.componentInstance.handleDelete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#create_casefile_review_delete')).toBeNull();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it.each(['false', 'reject'])(
    'shows the shared error banner on Delete navigation %s and allows another attempt',
    async (failure) => {
      loadReview();
      const saved = structuredClone(getState(TestBed.inject(CasesDraftCasefileStore)));
      if (failure === 'false') router.navigateByUrl.mockResolvedValueOnce(false);
      else router.navigateByUrl.mockRejectedValueOnce(new Error('Synthetic failure'));
      await fixture.componentInstance.handleDelete();
      expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
      expect(TestBed.inject(UtilsService).scrollToTop).toHaveBeenCalledOnce();
      expect(getState(TestBed.inject(CasesDraftCasefileStore))).toEqual(saved);
      await fixture.componentInstance.handleDelete();
      expect(router.navigateByUrl).toHaveBeenCalledTimes(2);
    },
  );

  it('ignores repeat Delete or decision calls while Delete navigation is pending', async () => {
    loadReview();
    let finish!: (accepted: boolean) => void;
    router.navigateByUrl.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );
    const pending = fixture.componentInstance.handleDelete();
    await fixture.componentInstance.handleDelete();
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(router.navigateByUrl).toHaveBeenCalledOnce();
    finish(true);
    await pending;
    expect(fixture.componentInstance.busy()).toBe(false);
  });

  it.each(['SUBMITTED', 'RESUBMITTED'] as const)('renders decisions only for an eligible %s review', (status) => {
    const resolved = persisted();
    resolved.draft.casefile_status = status;
    loadReview(resolved);
    fixture.detectChanges();
    expect(decisionForm()).toBeDefined();
    expect(fixture.nativeElement.querySelector('#create_casefile_review_continue')).not.toBeNull();
  });

  it.each(['create', 'inputter-view', 'checker-view', 'approved', 'own draft'] as const)(
    'hides decisions for %s',
    (mode) => {
      const resolved = persisted();
      if (mode === 'approved') resolved.draft.casefile_status = 'PUBLISHING_PENDING';
      else if (mode === 'own draft') resolved.draft.submitted_by = 'BUU-CHECKER';
      else if (mode !== 'create') resolved.intent = mode;
      if (mode !== 'create') loadReview(resolved);
      fixture.detectChanges();
      expect(decisionForm()).toBeUndefined();
    },
  );

  it.each(['approve', 'reject'] as const)(
    'persists a validated %s once while preserving the saved and creation presentation',
    async (decision) => {
      const resolved = persisted();
      loadReview(resolved);
      maintenance.patchDraftCasefile.mockReturnValue(
        of(decisionResponse(resolved, decision === 'approve' ? 'PUBLISHING_PENDING' : 'REJECTED')),
      );
      const selected = {
        ...defaultCasesDraftNavigation('to-review', 'checker'),
        page: 3,
        direction: 'descending' as const,
      };
      selection.set(selected);
      const completeSubmission = vi.spyOn(store, 'completeSubmission');
      fixture.detectChanges();
      const creationBefore = structuredClone(getState(store));
      const persistedBefore = structuredClone(getState(TestBed.inject(CasesDraftCasefileStore)));
      const globalBefore = structuredClone(getState(TestBed.inject(GlobalStore)));
      const child = decisionForm();
      child.form.setValue({
        create_casefile_review_decision: decision,
        create_casefile_review_rejection_reason: 'Synthetic reason',
      });
      child.handleContinue();
      await fixture.whenStable();
      expect(router.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/cases/draft/check-and-validate/tabs#to-review');
      expect(draftNavigation.dashboardUrl).toHaveBeenCalledExactlyOnceWith(selected);
      expect(selection()).toEqual(selected);
      expect(getState(store)).toEqual(creationBefore);
      expect(getState(TestBed.inject(CasesDraftCasefileStore))).toEqual(persistedBefore);
      expect(getState(TestBed.inject(GlobalStore))).toEqual(globalBefore);
      expect(maintenance.patchDraftCasefile).toHaveBeenCalledExactlyOnceWith(
        17,
        {
          business_unit_id: 44,
          casefile_status: decision === 'approve' ? 'PUBLISHING_PENDING' : 'REJECTED',
          ...(decision === 'reject' ? { status_message: 'Synthetic reason' } : {}),
        },
        '"0"',
      );
      expect(completeSubmission).not.toHaveBeenCalled();
      expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
      expect(maintenance.getMajorCreditors).not.toHaveBeenCalled();
    },
  );

  it('uses default to-review context when the current checker selection belongs to another queue', async () => {
    loadReview();
    maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse()));
    const selected = { ...defaultCasesDraftNavigation('rejected', 'checker'), page: 4 };
    selection.set(selected);
    fixture.detectChanges();
    decisionForm().form.controls.create_casefile_review_decision.setValue('approve');
    decisionForm().handleContinue();
    await fixture.whenStable();
    expect(draftNavigation.dashboardUrl).toHaveBeenCalledExactlyOnceWith(
      defaultCasesDraftNavigation('to-review', 'checker'),
    );
    expect(router.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/cases/draft/check-and-validate/tabs#to-review');
    expect(selection()).toEqual(defaultCasesDraftNavigation('to-review', 'checker'));
  });

  it('retains invalid local input without navigating', async () => {
    loadReview();
    fixture.detectChanges();
    const child = decisionForm();
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    fixture.nativeElement.querySelector('#create_casefile_review_decision-reject').click();
    fixture.detectChanges();
    const reason = fixture.nativeElement.querySelector(
      '#create_casefile_review_rejection_reason',
    ) as HTMLTextAreaElement;
    reason.value = '   ';
    reason.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(child.form.controls.create_casefile_review_rejection_reason.value).toBe('   ');
    expect(fixture.nativeElement.textContent).toContain('Enter reason for rejection');
  });

  it.each(['false', 'rejected'] as const)(
    'retains decision and reason on %s navigation with the safe banner',
    async (result) => {
      loadReview();
      maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse(persisted(), 'REJECTED')));
      if (result === 'false') router.navigateByUrl.mockResolvedValueOnce(false);
      else router.navigateByUrl.mockRejectedValueOnce(new Error('Synthetic navigation failure'));
      fixture.detectChanges();
      const child = decisionForm();
      fixture.nativeElement.querySelector('#create_casefile_review_decision-reject').click();
      fixture.detectChanges();
      const reason = fixture.nativeElement.querySelector(
        '#create_casefile_review_rejection_reason',
      ) as HTMLTextAreaElement;
      reason.value = 'Synthetic retained reason';
      reason.dispatchEvent(new Event('input', { bubbles: true }));
      const before = structuredClone(getState(TestBed.inject(CasesDraftCasefileStore)));
      fixture.nativeElement
        .querySelector('form')
        .dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
      await fixture.whenStable();
      fixture.detectChanges();
      expect(decisionForm()).toBe(child);
      expect(fixture.nativeElement.querySelector('#create_casefile_review_decision-reject').checked).toBe(true);
      expect(fixture.nativeElement.querySelector('#create_casefile_review_rejection_reason').value).toBe(
        'Synthetic retained reason',
      );
      expect(child.form.getRawValue()).toEqual({
        create_casefile_review_decision: 'reject',
        create_casefile_review_rejection_reason: 'Synthetic retained reason',
      });
      expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
      expect(TestBed.inject(UtilsService).scrollToTop).toHaveBeenCalled();
      expect(getState(TestBed.inject(CasesDraftCasefileStore))).toEqual(before);
      expect(fixture.componentInstance.busy()).toBe(false);
    },
  );

  it.each(['permission', 'status'] as const)(
    'rechecks live %s before accepting a retained form completion',
    async (condition) => {
      loadReview();
      fixture.detectChanges();
      const child = decisionForm();
      child.form.controls.create_casefile_review_decision.setValue('approve');
      if (condition === 'permission')
        userState.set({
          ...userState(),
          business_unit_users: [
            { ...userState().business_unit_users[0], permissions: [{ permission_id: 21, permission_name: 'Create' }] },
          ],
        });
      else {
        const replacement = persisted();
        replacement.draft.casefile_status = 'PUBLISHING_PENDING';
        TestBed.inject(CasesDraftCasefileStore).loadResolved(replacement);
      }
      child.handleContinue();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(decisionForm()).toBeUndefined();
    },
  );

  it('ignores duplicate decision completion while navigation is pending', async () => {
    loadReview();
    maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse()));
    let finish!: (value: boolean) => void;
    router.navigateByUrl.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );
    fixture.detectChanges();
    const child = decisionForm();
    child.form.controls.create_casefile_review_decision.setValue('approve');
    child.handleContinue();
    child.handleContinue();
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledOnce());
    expect(fixture.componentInstance.busy()).toBe(true);
    finish(true);
    await vi.waitFor(() => expect(fixture.componentInstance.busy()).toBe(false));
  });

  it.each(['SUBMITTED', 'RESUBMITTED'] as const)(
    'replaces old decision, reason and errors for another eligible %s draft',
    async (status) => {
      const first = persisted();
      first.draft.casefile_status = status;
      loadReview(first);
      fixture.detectChanges();
      const previous = decisionForm();
      fixture.nativeElement.querySelector('#create_casefile_review_decision-reject').click();
      fixture.detectChanges();
      const reason = fixture.nativeElement.querySelector(
        '#create_casefile_review_rejection_reason',
      ) as HTMLTextAreaElement;
      reason.value = 'x'.repeat(251);
      reason.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.nativeElement
        .querySelector('form')
        .dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      expect(previous.formErrorSummaryMessage).not.toHaveLength(0);
      expect(fixture.nativeElement.textContent).toContain('Reason for rejection must be 250 characters or fewer');
      const second = persisted();
      second.draft.draft_casefile_id = first.draft.draft_casefile_id + 1;
      second.draft.casefile_status = status;
      loadReview(second);
      fixture.detectChanges();
      await fixture.whenStable();
      const replacement = decisionForm();
      expect(replacement).not.toBe(previous);
      expect(replacement.form.getRawValue()).toEqual({
        create_casefile_review_decision: null,
        create_casefile_review_rejection_reason: '',
      });
      expect(replacement.formErrorSummaryMessage).toEqual([]);
      expect(replacement.reasonValue()).toBe('');
      expect(replacement.reasonError()).toBe(false);
      expect(fixture.nativeElement.querySelector('.govuk-error-summary')).toBeNull();
      expect(fixture.nativeElement.querySelector('#create_casefile_review_rejection_reason')).toBeNull();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    },
  );

  it('hydrates completed persisted data without another request or creation controls', () => {
    const resolved = persisted();
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
    routeData.next({ draftCasefile: resolved, casefileIntent: 'checker-review' });
    fixture.detectChanges();
    expect(store.caseTypeSelection()).toEqual(resolved.state.caseTypeSelection);
    expect(TestBed.inject(CasesDraftCasefileStore).etag()).toBe('"0"');
    expect(fixture.nativeElement.textContent).toContain('Test Country One');
    expect(fixture.nativeElement.querySelector('#create_casefile_review_submit')).toBeNull();
    expect(fixture.nativeElement.querySelector('#review-term-change-1')).toBeNull();
    expect(fixture.nativeElement.querySelector('#review-term-remove-1')).toBeNull();
    expect(maintenance.getMajorCreditors).not.toHaveBeenCalled();
  });
  it.each(['inputter-view', 'checker-view', 'checker-review'] as const)(
    'guards every creation handler in %s',
    async (intent) => {
      const resolved = { ...persisted(), intent };
      TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = intent;
      routeData.next({ draftCasefile: resolved, casefileIntent: intent });
      fixture.detectChanges();
      const before = structuredClone(getState(store));
      const component = fixture.componentInstance;
      await component.handleSubmit();
      await component.handleChange('respondent');
      await component.handleTermChange(1);
      await component.handleTermRemove(1);
      component.handleCancel();
      expect(getState(store)).toEqual(before);
      expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    },
  );
  it('replaces optional state and references on A to B route reuse', () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
    const first = persisted();
    first.state.commentsAndNotes = { comment: 'First case', note: 'First notes' };
    routeData.next({ draftCasefile: first });
    fixture.detectChanges();
    const second = persisted();
    second.draft.draft_casefile_id = 18;
    second.state.applicantDetails = null;
    second.state.commentsAndNotes = null;
    second.references = {
      ...second.references,
      countries: second.references.countries.map((country) => ({ ...country, country_name: 'Replacement country' })),
    };
    routeData.next({ draftCasefile: second });
    fixture.detectChanges();
    expect(store.applicantDetails()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('First case');
    expect(fixture.nativeElement.textContent).toContain('Replacement country');
    expect(TestBed.inject(CasesDraftCasefileStore).draft()?.draft_casefile_id).toBe(18);
  });
  it.each(['authentication', 'release', 'identity', 'all permissions'])(
    'immediately hides sensitive persisted DOM on %s loss',
    (condition) => {
      TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
      routeData.next({ draftCasefile: persisted() });
      fixture.detectChanges();
      if (condition === 'authentication') authenticated.set(false);
      if (condition === 'release') featureFlags.set({});
      if (condition === 'identity') userState.set({ ...userState(), user_id: 55 });
      if (condition === 'all permissions') userState.set({ ...userState(), business_unit_users: [] });
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#review-orderTerms')).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('Synthetic Respondent');
    },
  );
  it('retains readable data when checker permission is lost but inputter permission remains', () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
    routeData.next({ draftCasefile: persisted() });
    fixture.detectChanges();
    userState.set({
      ...userState(),
      business_unit_users: [
        { ...userState().business_unit_users[0], permissions: [{ permission_id: 21, permission_name: 'Create' }] },
      ],
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#review-orderTerms')).not.toBeNull();
    expect(TestBed.inject(CasesDraftCasefileStore).draft()).not.toBeNull();
  });
  it('returns persisted summaries to their authorised dashboard', () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
    routeData.next({ draftCasefile: persisted() });
    fixture.detectChanges();
    fixture.componentInstance.handleBack();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/cases/draft/check-and-validate/tabs#to-review');
  });
  it.each([
    ['checker', 21, 'inputter', '/cases/draft/create-and-manage/tabs#in-review'],
    ['inputter', 22, 'checker', '/cases/draft/check-and-validate/tabs#to-review'],
  ] as const)(
    'returns from %s through the remaining authorised dashboard after permission loss',
    (preferred, permission, remaining, url) => {
      TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] =
        preferred === 'checker' ? 'checker-view' : 'inputter-view';
      routeData.next({
        draftCasefile: persisted({
          intent: preferred === 'checker' ? 'checker-view' : 'inputter-view',
          dashboardMode: preferred,
        }),
      });
      fixture.detectChanges();
      userState.set({
        ...userState(),
        business_unit_users: [
          {
            ...userState().business_unit_users[0],
            permissions: [{ permission_id: permission, permission_name: 'Remaining' }],
          },
        ],
      });
      fixture.detectChanges();
      fixture.componentInstance.handleBack();
      expect(draftNavigation.persistedDashboardUrl).toHaveBeenCalledWith(remaining);
      expect(router.navigateByUrl).toHaveBeenCalledWith(url);
      expect(TestBed.inject(CasesDraftCasefileStore).draft()).not.toBeNull();
    },
  );
  it('keeps the preferred inputter dashboard while its permission remains', () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'inputter-view';
    routeData.next({ draftCasefile: persisted({ intent: 'inputter-view', dashboardMode: 'inputter' }) });
    fixture.detectChanges();
    fixture.componentInstance.handleBack();
    expect(draftNavigation.persistedDashboardUrl).toHaveBeenCalledWith('inputter');
  });
  it('discards all-rejected return authority when inputter permission is lost', () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'inputter-view';
    routeData.next({ draftCasefile: persisted({ intent: 'inputter-view', dashboardMode: 'inputter' }) });
    draftNavigation.contextForPlaceholder.mockReturnValue({} as never);
    fixture.detectChanges();
    userState.set({
      ...userState(),
      business_unit_users: [
        { ...userState().business_unit_users[0], permissions: [{ permission_id: 22, permission_name: 'Checker' }] },
      ],
    });
    fixture.detectChanges();
    fixture.componentInstance.handleBack();
    expect(draftNavigation.returnFromPlaceholder).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/cases/draft/check-and-validate/tabs#to-review');
  });
  it.each(['false', 'rejected'])(
    'retains saved data and reports %s navigation after dashboard downgrade',
    async (failure) => {
      TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-view';
      routeData.next({ draftCasefile: persisted({ intent: 'checker-view' }) });
      fixture.detectChanges();
      userState.set({
        ...userState(),
        business_unit_users: [
          { ...userState().business_unit_users[0], permissions: [{ permission_id: 21, permission_name: 'Inputter' }] },
        ],
      });
      if (failure === 'false') router.navigateByUrl.mockResolvedValue(false);
      else router.navigateByUrl.mockRejectedValue(new Error('Navigation failed'));
      fixture.componentInstance.handleBack();
      await fixture.whenStable();
      expect(router.navigateByUrl).toHaveBeenCalledWith('/cases/draft/create-and-manage/tabs#in-review');
      expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
      expect(TestBed.inject(CasesDraftCasefileStore).draft()).not.toBeNull();
      expect(fixture.componentInstance.busy()).toBe(false);
    },
  );
  it('keeps persisted content hidden until completed resolver data exists', () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#review-heading')).toBeNull();
    expect(fixture.componentInstance.reviewable()).toBe(false);
    fixture.componentInstance.handleBack();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
  it.each([
    'view intent',
    'own submission',
    'published',
    'review permission',
    'release',
    'authentication',
    'identity',
    'cleared envelope',
  ])('suppresses review eligibility on %s', (condition) => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
    const result = persisted();
    if (condition === 'view intent') result.intent = 'checker-view';
    if (condition === 'own submission') result.draft.submitted_by = 'BUU-CHECKER';
    if (condition === 'published') result.draft.casefile_status = 'PUBLISHED';
    routeData.next({ draftCasefile: result });
    fixture.detectChanges();
    if (condition === 'review permission')
      userState.set({
        ...userState(),
        business_unit_users: [
          { ...userState().business_unit_users[0], permissions: [{ permission_id: 21, permission_name: 'Create' }] },
        ],
      });
    if (condition === 'release') featureFlags.set({});
    if (condition === 'authentication') authenticated.set(false);
    if (condition === 'identity') userState.set({ ...userState(), user_id: 55 });
    if (condition === 'cleared envelope') TestBed.inject(CasesDraftCasefileStore).resetStore();
    expect(fixture.componentInstance.reviewable()).toBe(false);
  });
  it('allows live review only for a different submitter with current checker access', () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
    routeData.next({ draftCasefile: persisted() });
    fixture.detectChanges();
    expect(fixture.componentInstance.reviewable()).toBe(true);
  });
  it('retains all-rejected origin and uses its existing return helper before dashboard fallback', async () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'inputter-view';
    routeData.next({
      draftCasefile: persisted({ intent: 'inputter-view', context: 'inputter', dashboardMode: 'inputter' }),
    });
    draftNavigation.contextForPlaceholder.mockReturnValue({} as never);
    fixture.detectChanges();
    fixture.componentInstance.handleBack();
    await Promise.resolve();
    expect(draftNavigation.returnFromPlaceholder).toHaveBeenCalledWith('details', '17');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
  it.each(['false', 'rejected'])('preserves persisted data and reports a %s all-rejected return', async (failure) => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'inputter-view';
    routeData.next({ draftCasefile: persisted({ intent: 'inputter-view' }) });
    draftNavigation.contextForPlaceholder.mockReturnValue({} as never);
    if (failure === 'false') draftNavigation.returnFromPlaceholder.mockResolvedValue(false);
    else draftNavigation.returnFromPlaceholder.mockRejectedValue(new Error('Navigation failed'));
    fixture.detectChanges();
    fixture.componentInstance.handleBack();
    await fixture.whenStable();
    expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    expect(TestBed.inject(CasesDraftCasefileStore).draft()).not.toBeNull();
    expect(fixture.componentInstance.busy()).toBe(false);
  });
  it('stops consuming completed route data when destroyed', () => {
    TestBed.inject(ActivatedRoute).snapshot.data['casefileIntent'] = 'checker-review';
    fixture.destroy();
    routeData.next({ draftCasefile: persisted() });
    expect(TestBed.inject(CasesDraftCasefileStore).draft()).toBeNull();
  });
  it('renders creation safely when optional route references are absent', () => {
    TestBed.inject(ActivatedRoute).snapshot.data = { casefileIntent: 'create' };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#create_casefile_review_submit')).not.toBeNull();
  });
  it('opens term removal in creation mode with its accepted selection', async () => {
    seedCompleteDraft();
    const termId = store.orderTerms()[0].termId;
    await fixture.componentInstance.handleTermRemove(termId);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/cases/create-casefile/order-terms/remove/0');
    expect(store.orderTerms()[0].termId).toBe(termId);
  });
  it('renders Check case details during creation even with respondent details and returns without changing state', () => {
    seedCompleteDraft();
    fixture.detectChanges();
    const before = {
      caseTypeSelection: store.caseTypeSelection(),
      taskStatuses: store.taskStatuses(),
      unsavedChanges: store.unsavedChanges(),
      stateChanges: store.stateChanges(),
    };
    expect(fixture.nativeElement.querySelector('.govuk-grid-column-two-thirds')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.govuk-grid-column-two-thirds h1')?.textContent.trim()).toBe(
      'Check case details',
    );
    fixture.nativeElement.querySelector('a.govuk-back-link').click();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/cases/create-casefile/task-list');
    expect({
      caseTypeSelection: store.caseTypeSelection(),
      taskStatuses: store.taskStatuses(),
      unsavedChanges: store.unsavedChanges(),
      stateChanges: store.stateChanges(),
    }).toEqual(before);
  });
  const seedCompleteDraft = () =>
    patchState(
      store as unknown as WritableStateSource<ICasesCreateCasefileState>,
      createCasesCreateCasefileReviewState(),
    );

  it('submits the mapped case and hands successful submission to the placeholder', async () => {
    seedCompleteDraft();
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.createDraftCasefile).toHaveBeenCalledOnce();
    expect(maintenance.createDraftCasefile.mock.calls[0][0]).toMatchObject({
      business_unit_id: 44,
      casefile_type: 'REMO In',
    });
    expect(store.submissionSucceeded()).toBe(true);
    expect(getState(store)).toEqual({ ...CASES_CREATE_CASEFILE_STATE, submissionSucceeded: true });
    expect(router.navigateByUrl).toHaveBeenCalledWith('/cases/create-casefile/submission-confirmation');
  });

  it('retains a new case after a blocked POST until a deliberate successful retry', async () => {
    seedCompleteDraft();
    const before = structuredClone(getState(store));
    const error = new HttpErrorResponse({ status: 503, headers: new HttpHeaders({ 'X-Opal-Session': 'unavailable' }) });
    maintenance.createDraftCasefile.mockReturnValueOnce(throwError(() => error));
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.createDraftCasefile).toHaveBeenCalledOnce();
    expect(getState(store)).toEqual(before);
    expect(fixture.componentInstance.blocked()).toBe(false);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.createDraftCasefile).toHaveBeenCalledTimes(2);
    expect(maintenance.createDraftCasefile.mock.calls[1]).toEqual(maintenance.createDraftCasefile.mock.calls[0]);
    expect(store.submissionSucceeded()).toBe(true);
  });

  it('blocks duplicate submission and changes while waiting for the POST', async () => {
    seedCompleteDraft();
    const pending = new Subject<HttpResponse<unknown>>();
    maintenance.createDraftCasefile.mockReturnValue(pending);
    const submit = fixture.componentInstance.handleSubmit();
    await Promise.resolve();
    await fixture.componentInstance.handleSubmit();
    await fixture.componentInstance.handleChange('respondent');
    fixture.componentInstance.handleBack();
    expect(fixture.componentInstance.blocked()).toBe(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#create_casefile_review_submit').disabled).toBe(false);
    fixture.nativeElement.querySelector('#create_casefile_review_submit').click();
    fixture.nativeElement.querySelector('#create_casefile_review_submit').click();
    expect(maintenance.createDraftCasefile).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    pending.next(new HttpResponse({ status: 201, body: { draft_casefile_id: 123, casefile_status: 'SUBMITTED' } }));
    await submit;
  });

  it.each([0, 400, 401, 403, 409, 500, 503])('preserves the draft after HTTP %i', async (status) => {
    seedCompleteDraft();
    const before = structuredClone(getState(store));
    maintenance.createDraftCasefile.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    await fixture.componentInstance.handleSubmit();
    fixture.detectChanges();
    expect(getState(store)).toEqual(before);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#review-errors')).toBeNull();
    expect(fixture.componentInstance.blocked()).toBe(false);
  });

  it('resolves selected major creditor IDs to codes before posting', async () => {
    seedCompleteDraft();
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, {
      orderTerms: [
        {
          ...store.orderTerms()[0],
          creditor: { type: 'major', majorCreditorId: 77, displayName: 'Synthetic creditor' },
        },
      ],
    });
    maintenance.getMajorCreditors.mockReturnValue(
      of({
        refData: [
          {
            major_creditor_id: 77,
            major_creditor_code: '0077',
            business_unit_id: 44,
            active: true,
            central_authority: false,
          },
        ],
      }),
    );
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.getMajorCreditors).toHaveBeenCalledWith({
      business_unit_id: 44,
      active: true,
      central_authority: false,
    });
    expect(
      maintenance.createDraftCasefile.mock.calls[0][0].casefile.respondent_account.order_details.order_terms[0],
    ).toMatchObject({ major_creditor_code: '0077' });
  });

  it('retains the draft when submission reference data cannot be loaded', async () => {
    seedCompleteDraft();
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, {
      orderTerms: [
        {
          ...store.orderTerms()[0],
          creditor: { type: 'major', majorCreditorId: 77, displayName: 'Synthetic creditor' },
        },
      ],
    });
    const before = structuredClone(getState(store));
    maintenance.getMajorCreditors.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(getState(store)).toEqual(before);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('unsubscribes when the review page is destroyed without applying a later receipt', async () => {
    seedCompleteDraft();
    const pending = new Subject<HttpResponse<unknown>>();
    maintenance.createDraftCasefile.mockReturnValue(pending);
    const submit = fixture.componentInstance.handleSubmit();
    fixture.destroy();
    await submit;
    expect(pending.observed).toBe(false);
    expect(store.submissionSucceeded()).toBe(false);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('reports mapping failures without sending or discarding the case', async () => {
    seedCompleteDraft();
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, {
      orderDetails: { ...store.orderDetails()!, applicationId: 999 },
    });
    const before = structuredClone(getState(store));
    await fixture.componentInstance.handleSubmit();
    fixture.detectChanges();
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(getState(store)).toEqual(before);
    expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    expect(fixture.nativeElement.querySelector('#review-errors')).toBeNull();
  });

  it('retries confirmation navigation without repeating a successful POST', async () => {
    seedCompleteDraft();
    router.navigateByUrl.mockResolvedValueOnce(false);
    await fixture.componentInstance.handleSubmit();
    expect(store.submissionSucceeded()).toBe(true);
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.createDraftCasefile).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).toHaveBeenCalledTimes(2);
    expect(getState(store)).toEqual({ ...CASES_CREATE_CASEFILE_STATE, submissionSucceeded: true });
  });

  it.each([
    new HttpResponse({ status: 200, body: { draft_casefile_id: 123, casefile_status: 'SUBMITTED' } }),
    new HttpResponse({ status: 201, body: null }),
    new HttpResponse({ status: 201, body: { draft_casefile_id: 0, casefile_status: 'SUBMITTED' } }),
    new HttpResponse({ status: 201, body: { draft_casefile_id: 123, casefile_status: 'DRAFT' } }),
  ])('does not show confirmation for an invalid receipt', async (response) => {
    seedCompleteDraft();
    const before = structuredClone(getState(store));
    maintenance.createDraftCasefile.mockReturnValue(of(response));
    await fixture.componentInstance.handleSubmit();
    expect(getState(store)).toEqual(before);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('keeps the correction context if Back is activated during a pending Change navigation', async () => {
    let finish!: (value: boolean) => void;
    router.navigateByUrl.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );
    const change = fixture.componentInstance.handleChange('respondent');
    fixture.componentInstance.handleBack();
    expect(TestBed.inject(CasesCreateCasefileReviewNavigationService).context()?.section).toBe('respondent');
    finish(true);
    await change;
    expect(router.navigateByUrl).toHaveBeenCalledOnce();
  });
  it('reports a failed correction navigation and clears only its return context', async () => {
    router.navigateByUrl.mockRejectedValueOnce(new Error('Synthetic navigation failure'));
    await fixture.componentInstance.handleChange('commentsAndNotes');
    fixture.detectChanges();
    expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    expect(TestBed.inject(CasesCreateCasefileReviewNavigationService).context()).toBeNull();
    expect(fixture.nativeElement.querySelector('#review-errors')).toBeNull();
    await fixture.componentInstance.handleChange('untrusted-section');
    expect(router.navigateByUrl).toHaveBeenCalledOnce();
  });

  it('rolls back failed term navigation without changing accepted values', async () => {
    patchState(
      store as unknown as WritableStateSource<ICasesCreateCasefileState>,
      createCasesCreateCasefileReviewState(),
    );
    const before = structuredClone(store.orderTerms());
    const id = before[0].termId;
    router.navigateByUrl.mockResolvedValueOnce(false);
    await fixture.componentInstance.handleTermChange(id);
    expect(store.orderTermAmendment()).toBeNull();
    expect(store.orderTerms()).toEqual(before);
    router.navigateByUrl.mockRejectedValueOnce(new Error('Synthetic navigation failure'));
    await fixture.componentInstance.handleTermRemove(id);
    expect(store.orderTermRemoval()).toBeNull();
    expect(store.orderTerms()).toEqual(before);
    expect(TestBed.inject(CasesCreateCasefileReviewNavigationService).context()).toBeNull();
    await fixture.componentInstance.handleTermChange(-1);
    await fixture.componentInstance.handleTermRemove(-1);
    expect(router.navigateByUrl).toHaveBeenCalledTimes(2);
  });

  it('does not roll back an amendment changed while navigation is pending', async () => {
    patchState(
      store as unknown as WritableStateSource<ICasesCreateCasefileState>,
      createCasesCreateCasefileReviewState(),
    );
    let finish!: (value: boolean) => void;
    router.navigateByUrl.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );
    const pending = fixture.componentInstance.handleTermChange(store.orderTerms()[0].termId);
    store.setUnsavedChanges(true);
    finish(false);
    await pending;
    expect(store.orderTermAmendment()).not.toBeNull();
    expect(store.unsavedChanges()).toBe(true);
  });

  it('retains accepted data when opening cancellation and selects organisation corrections by active case type', async () => {
    const state = createCasesCreateCasefileReviewState();
    state.caseTypeSelection = { caseType: 'REMO In', applicantType: 'Organisation' };
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, state);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#review-applicant')).toBeNull();
    await fixture.componentInstance.handleChange('applicant');
    expect(router.navigateByUrl).toHaveBeenLastCalledWith('/cases/create-casefile/applicant-details/organisation');
    const before = structuredClone(getState(store));
    fixture.componentInstance.handleCancel();
    await Promise.resolve();
    expect(router.navigateByUrl).toHaveBeenLastCalledWith('/cases/create-casefile/cancel');
    expect(getState(store)).toEqual(before);
  });
  it('renders an applicable organisation and separates minor-creditor bank details from the term card', () => {
    const state = createCasesCreateCasefileReviewState();
    state.caseTypeSelection = { caseType: 'REMO In', applicantType: 'Organisation' };
    state.applicantDetails = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.savedNone;
    state.minorCreditors = [
      { sequenceNumber: 1, displayName: 'Synthetic creditor', details: MINOR_CREDITOR_DETAILS_MOCK },
    ];
    state.orderTerms[0].creditor = { type: 'minor', sequenceNumber: 1 };
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, state);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#review-applicant').textContent).toContain('Example Organisation');
    const card = fixture.componentInstance.cards()[0];
    expect(card.bankRows).toEqual([]);
    expect(card.minor?.id).toBe('minor-creditor-1-term-' + state.orderTerms[0].termId);
    expect(card.minor?.rows.some((row) => row.id === 'address')).toBe(true);
    expect(card.minor?.bankRows.length).toBeGreaterThan(0);
  });

  it('renders an unmatched minor creditor without fabricating creditor details', () => {
    seedCompleteDraft();
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, {
      orderTerms: [{ ...store.orderTerms()[0], creditor: { type: 'minor', sequenceNumber: 99 } }],
    });
    expect(fixture.componentInstance.cards()[0].minor).toBeNull();
  });

  it('passes the cached central authority into the payload mapper without fetching ordinary creditors', async () => {
    seedCompleteDraft();
    const authority = {
      major_creditor_id: 501,
      major_creditor_code: 'CA01',
      business_unit_id: 44,
      active: true,
      central_authority: true,
      name: 'Synthetic authority',
      address_line_1: 'Test Street',
      address_line_2: null,
      address_line_3: null,
      address_line_4: null,
      address_line_5: null,
      postcode: null,
      country_id: null,
      country_name: null,
      contact_name: null,
      contact_email: null,
    };
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, {
      centralAuthorityDetails: { remoReference: 'TEST', centralAuthorityReference: 'REF', majorCreditor: authority },
    });
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.getMajorCreditors).not.toHaveBeenCalled();
    expect(maintenance.createDraftCasefile.mock.calls[0][0].casefile.respondent_account.central_authority_code).toBe(
      'CA01',
    );
  });

  it('does not post when destroyed immediately after reference data arrives', async () => {
    seedCompleteDraft();
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, {
      orderTerms: [
        {
          ...store.orderTerms()[0],
          creditor: { type: 'major', majorCreditorId: 77, displayName: 'Synthetic creditor' },
        },
      ],
    });
    const before = structuredClone(getState(store));
    const pending = new Subject<{ refData: [] }>();
    maintenance.getMajorCreditors.mockReturnValue(pending);
    const submit = fixture.componentInstance.handleSubmit();
    pending.next({ refData: [] });
    fixture.destroy();
    await submit;
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(getState(store)).toEqual(before);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not accept a receipt when destroyed before its continuation runs', async () => {
    seedCompleteDraft();
    const before = structuredClone(getState(store));
    const pending = new Subject<HttpResponse<unknown>>();
    maintenance.createDraftCasefile.mockReturnValue(pending);
    const submit = fixture.componentInstance.handleSubmit();
    pending.next(new HttpResponse({ status: 201, body: { draft_casefile_id: 123, casefile_status: 'SUBMITTED' } }));
    fixture.destroy();
    await submit;
    expect(getState(store)).toEqual(before);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('opens the accepted term correction and preserves its return context', async () => {
    seedCompleteDraft();
    const term = store.orderTerms()[0];
    await fixture.componentInstance.handleTermChange(term.termId);
    expect(router.navigateByUrl).toHaveBeenCalledWith(
      '/cases/create-casefile/order-terms/add/' + encodeURIComponent(term.resultId),
    );
    expect(store.orderTermAmendment()?.termId).toBe(term.termId);
    expect(TestBed.inject(CasesCreateCasefileReviewNavigationService).context()).toEqual({
      origin: 'review',
      section: 'orderTerm',
      termId: term.termId,
    });
  });

  it('blocks every edit and cancellation while a correction navigation is pending', async () => {
    seedCompleteDraft();
    const before = structuredClone(getState(store));
    let finish!: (value: boolean) => void;
    router.navigateByUrl.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );
    const change = fixture.componentInstance.handleChange('respondent');
    await fixture.componentInstance.handleTermChange(store.orderTerms()[0].termId);
    await fixture.componentInstance.handleTermRemove(store.orderTerms()[0].termId);
    fixture.componentInstance.handleCancel();
    expect(router.navigateByUrl).toHaveBeenCalledOnce();
    expect(getState(store)).toEqual(before);
    finish(true);
    await change;
  });
  const seedAmendment = () => {
    const resolved = persisted({
      intent: 'inputter-amend',
      mode: 'amend',
      context: 'inputter',
      dashboardMode: 'inputter',
    });
    resolved.draft.casefile_status = 'REJECTED';
    TestBed.inject(CasesDraftCasefileStore).loadResolved(resolved);
    seedCompleteDraft();
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, { submissionIntent: 'amendment' });
    maintenance.getCountries.mockReturnValue(
      of({ refData: TestBed.inject(ActivatedRoute).snapshot.data['countries'].refData }),
    );
    maintenance.getMaintenanceApplications.mockReturnValue(
      of({ refData: TestBed.inject(ActivatedRoute).snapshot.data['applications'].refData }),
    );
    maintenance.getResults.mockReturnValue(
      of({ refData: store.orderTerms().map((term) => ({ result_id: term.resultId, active: true })) }),
    );
    const body = { ...resolved.draft, casefile_status: 'RESUBMITTED', submitted_by: 'BUU-CHECKER' };
    maintenance.replaceDraftCasefile.mockReturnValue(
      of(new HttpResponse({ status: 200, body, headers: new HttpHeaders({ ETag: '"1"' }) })),
    );
    return TestBed.inject(CasesDraftCasefileStore);
  };

  it('never falls back to POST after losing amendment context', async () => {
    seedAmendment().resetStore();
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
  });
  it('does not submit an amendment whose saved context is cleared while references are pending', async () => {
    const saved = seedAmendment();
    const before = structuredClone(getState(store));
    const countries = new Subject<{ refData: [] }>();
    maintenance.getCountries.mockReturnValue(countries);
    const work = fixture.componentInstance.handleSubmit();
    saved.resetStore();
    countries.next({ refData: [] });
    countries.complete();
    await work;
    expect(getState(store)).toEqual(before);
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
  it('clears both stores after verified completion and retries only originating-list navigation', async () => {
    const saved = seedAmendment();
    expect(fixture.componentInstance.editable()).toBe(true);
    router.navigateByUrl.mockResolvedValueOnce(false);
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
    expect(saved.draft()).toBeNull();
    expect(saved.identity()).toBeNull();
    expect(store.submissionSucceeded()).toBe(false);
    expect(store.respondentDetails()).toBeNull();
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).toHaveBeenLastCalledWith('/cases/draft/create-and-manage/tabs#rejected');
  });
  it.each([400, 422, 409, 0, 503])('retains all corrections after PUT failure %i', async (status) => {
    const saved = seedAmendment();
    const before = structuredClone(getState(store));
    maintenance.replaceDraftCasefile.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    await fixture.componentInstance.handleSubmit();
    expect(getState(store)).toEqual(before);
    expect(saved.etag()).toBe('"0"');
    expect(saved.requiresReload()).toBe(![400, 422].includes(status));
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.replaceDraftCasefile).toHaveBeenCalledTimes([400, 422].includes(status) ? 2 : 1);
  });

  it('allows only one PUT and blocks every mutation while it is pending', async () => {
    seedAmendment();
    const pending = new Subject<HttpResponse<unknown>>();
    maintenance.replaceDraftCasefile.mockReturnValue(pending);
    const first = fixture.componentInstance.handleSubmit();
    await fixture.whenStable();
    expect(fixture.componentInstance.submissionPending()).toBe(true);
    await fixture.componentInstance.handleSubmit();
    await fixture.componentInstance.handleChange('respondent');
    fixture.componentInstance.handleBack();
    fixture.componentInstance.handleCancel();
    expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    pending.complete();
    await first;
    expect(fixture.componentInstance.submissionPending()).toBe(false);
  });
  it.each(['missing', 'duplicate'])('blocks unavailable Result membership: %s', async (condition) => {
    seedAmendment();
    const result = { result_id: store.orderTerms()[0].resultId, active: condition !== 'inactive' };
    maintenance.getResults.mockReturnValue(
      of({ refData: condition === 'missing' ? [] : condition === 'duplicate' ? [result, result] : [result] }),
    );
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
  });
  it('aborts preflight when identity changes before references arrive', async () => {
    seedAmendment();
    const countries = new Subject<{ refData: [] }>();
    maintenance.getCountries.mockReturnValue(countries);
    const first = fixture.componentInstance.handleSubmit();
    authenticated.set(false);
    countries.next({ refData: [] });
    countries.complete();
    await first;
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
  });
  it('requires clean editable state for a fresh ID entry', () => {
    store.resetStore();
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
    store.setUnsavedChanges(true);
    expect(fixture.componentInstance.canDeactivate()).toBe(false);
    store.setUnsavedChanges(false);
    seedAmendment();
    expect(fixture.componentInstance.canDeactivate()).toBe(false);
  });
  it('rejects unfinished accepted state before starting preflight', async () => {
    const saved = seedAmendment();
    store.setUnsavedChanges(true);
    await fixture.componentInstance.handleSubmit();
    expect(maintenance.getCountries).not.toHaveBeenCalled();
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
    expect(saved.requiresReload()).toBe(false);
  });
  it('aborts if accepted edits change while preflight is pending', async () => {
    seedAmendment();
    const countries = new Subject<{ refData: [] }>();
    maintenance.getCountries.mockReturnValue(countries);
    const first = fixture.componentInstance.handleSubmit();
    patchState(store as unknown as WritableStateSource<ICasesCreateCasefileState>, { paymentArrangement: 'direct' });
    countries.next({ refData: [] });
    countries.complete();
    await first;
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
  });
  it.each(['getCountries', 'getMaintenanceApplications', 'getMajorCreditors', 'getResults'] as const)(
    'retains corrections and ready outcome when %s emits nothing during preflight',
    async (method) => {
      const saved = seedAmendment();
      const before = structuredClone(getState(store));
      maintenance[method].mockReturnValue(EMPTY);
      await fixture.componentInstance.handleSubmit();
      expect(getState(store)).toEqual(before);
      expect(saved.requiresReload()).toBe(false);
      expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
      expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    },
  );
  it('returns amendment review to its existing task list without discarding corrections', async () => {
    seedAmendment();
    const before = structuredClone(getState(store));
    fixture.componentInstance.handleBack();
    await fixture.whenStable();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/cases/create-casefile/task-list');
    expect(getState(store)).toEqual(before);
  });
  it.each(['authentication', 'identity', 'release'])(
    'blocks success continuation after %s changes',
    async (condition) => {
      const saved = seedAmendment();
      router.navigateByUrl.mockResolvedValueOnce(false);
      await fixture.componentInstance.handleSubmit();
      expect(saved.draft()).toBeNull();
      router.navigateByUrl.mockClear();
      if (condition === 'authentication') authenticated.set(false);
      else if (condition === 'identity') userState.set({ ...userState(), user_id: 99 });
      else featureFlags.set({});
      await fixture.componentInstance.handleSubmit();
      expect(store.submissionSucceeded()).toBe(false);
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
      expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    },
  );
  it('allows one originating-list navigation at a time after verified completion', async () => {
    await fixture.componentInstance.handleSubmit();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    seedAmendment();
    let finish!: (value: boolean) => void;
    router.navigateByUrl.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );
    const first = fixture.componentInstance.handleSubmit();
    await fixture.whenStable();
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledOnce());
    await fixture.componentInstance.handleSubmit();
    expect(router.navigateByUrl).toHaveBeenCalledOnce();
    finish(true);
    await first;
  });
  it('does not send PUT if review is destroyed after the last preflight value arrives', async () => {
    seedAmendment();
    const pending = new Subject<{ refData: [] }>();
    maintenance.getCountries.mockReturnValue(pending);
    const work = fixture.componentInstance.handleSubmit();
    pending.next({ refData: [] });
    pending.complete();
    fixture.destroy();
    await work;
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
  });
  it('rejects a late PUT receipt after its amendment identity is lost', async () => {
    const saved = seedAmendment();
    const before = structuredClone(getState(store));
    const pending = new Subject<HttpResponse<unknown>>();
    maintenance.replaceDraftCasefile.mockReturnValue(pending);
    const work = fixture.componentInstance.handleSubmit();
    await vi.waitFor(() => expect(pending.observed).toBe(true));
    authenticated.set(false);
    pending.next(
      new HttpResponse({
        status: 200,
        body: { ...saved.draft(), casefile_status: 'RESUBMITTED' },
        headers: new HttpHeaders({ ETag: '"2"' }),
      }),
    );
    pending.complete();
    await work;
    expect(store.submissionSucceeded()).toBe(false);
    expect(getState(store)).toEqual(before);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
  it.each(['response', 'error'] as const)(
    'ignores a queued PUT %s when review is destroyed before its continuation',
    async (outcome) => {
      const saved = seedAmendment();
      const before = structuredClone(getState(store));
      const envelope = structuredClone(getState(saved));
      const pending = new Subject<HttpResponse<unknown>>();
      maintenance.replaceDraftCasefile.mockReturnValue(pending);
      const work = fixture.componentInstance.handleSubmit();
      await vi.waitFor(() => expect(pending.observed).toBe(true));
      if (outcome === 'response') {
        pending.next(
          new HttpResponse({
            status: 200,
            body: { ...saved.draft(), casefile_status: 'RESUBMITTED' },
            headers: new HttpHeaders({ ETag: '"1"' }),
          }),
        );
      } else {
        pending.error(new HttpErrorResponse({ status: 503 }));
      }
      fixture.destroy();
      await work;
      expect(pending.observed).toBe(false);
      expect(getState(store)).toEqual(before);
      expect(getState(saved)).toEqual(envelope);
      expect(draftNavigation.recordAllRejectedResubmission).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(TestBed.inject(GlobalStore).bannerError().error).not.toBe(true);
    },
  );
  it('ignores a failed PUT after its amendment identity is lost', async () => {
    const saved = seedAmendment();
    const before = structuredClone(getState(store));
    const envelope = structuredClone(getState(saved));
    const pending = new Subject<HttpResponse<unknown>>();
    maintenance.replaceDraftCasefile.mockReturnValue(pending);
    const work = fixture.componentInstance.handleSubmit();
    await vi.waitFor(() => expect(pending.observed).toBe(true));
    authenticated.set(false);
    pending.error(new HttpErrorResponse({ status: 503 }));
    await work;
    expect(getState(store)).toEqual(before);
    expect(getState(saved)).toEqual(envelope);
    expect(draftNavigation.recordAllRejectedResubmission).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(TestBed.inject(GlobalStore).bannerError().error).not.toBe(true);
  });
  it.each(['empty', 'conflict', 'network'])(
    'locks %s submission without replay until authoritative re-entry',
    async (failure) => {
      const saved = seedAmendment();
      const before = structuredClone(getState(store));
      const envelope = structuredClone(saved.draft());
      maintenance.replaceDraftCasefile.mockReturnValue(
        failure === 'empty'
          ? EMPTY
          : throwError(() => new HttpErrorResponse({ status: failure === 'conflict' ? 409 : 0 })),
      );
      await fixture.componentInstance.handleSubmit();
      expect(getState(store)).toEqual(before);
      expect(saved.draft()).toEqual(envelope);
      expect(saved.etag()).toBe('"0"');
      await fixture.componentInstance.handleSubmit();
      expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
      expect(maintenance.getDraftCasefile).not.toHaveBeenCalled();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#create_casefile_review_submit').disabled).toBe(false);
      fixture.nativeElement.querySelector('#create_casefile_review_submit').click();
      fixture.nativeElement.querySelector('#create_casefile_review_submit').click();
      await fixture.whenStable();
      expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
    },
  );
  it('uses existing Back for authoritative re-entry when a reload is required without changing corrections', async () => {
    const saved = seedAmendment();
    saved.setRequiresReload(true);
    const before = structuredClone(getState(store));
    const envelope = structuredClone(getState(saved));
    router.navigateByUrl.mockResolvedValueOnce(false);
    fixture.componentInstance.handleBack();
    await fixture.whenStable();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/cases/create-casefile/task-list/17');
    expect(getState(store)).toEqual(before);
    expect(getState(saved)).toEqual(envelope);
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
    expect(maintenance.getDraftCasefile).not.toHaveBeenCalled();
  });
  it('does not reload a locked amendment after its authentication is revoked', async () => {
    const saved = seedAmendment();
    saved.setRequiresReload(true);
    const before = structuredClone(getState(store));
    const envelope = structuredClone(getState(saved));
    authenticated.set(false);
    fixture.componentInstance.handleBack();
    await fixture.whenStable();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(maintenance.getDraftCasefile).not.toHaveBeenCalled();
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
    expect(getState(store)).toEqual(before);
    expect(getState(saved)).toEqual(envelope);
  });
  it.each(['dashboard', 'all-rejected'] as const)(
    'captures %s success notice before clearing data and clears stale notice on failed navigation',
    async (origin) => {
      seedAmendment();
      const respondent = structuredClone(store.respondentDetails()!);
      if (origin === 'all-rejected') draftNavigation.contextForPlaceholder.mockReturnValue({ origin });
      router.navigateByUrl.mockResolvedValueOnce(false);
      await fixture.componentInstance.handleSubmit();
      expect(draftNavigation.amendmentReturnUrl).toHaveBeenCalledExactlyOnceWith(17);
      expect(draftNavigation.recordAllRejectedResubmission).toHaveBeenCalledWith({
        origin,
        identity: { userId: 10606, businessUnitId: 44, submittedBy: 'BUU-CHECKER' },
        draftCasefileId: 17,
        respondentForename: respondent.firstNames,
        respondentSurname: respondent.lastName,
      });
      expect(draftNavigation.clearAllRejectedSuccess).toHaveBeenCalledOnce();
      await fixture.componentInstance.handleSubmit();
      expect(draftNavigation.recordAllRejectedResubmission).toHaveBeenCalledTimes(2);
      expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
      expect(store.submissionSucceeded()).toBe(false);
    },
  );
  it('returns after verified completion even when the success notice is refused and never repeats PUT', async () => {
    const saved = seedAmendment();
    draftNavigation.recordAllRejectedResubmission.mockReturnValue(false);
    router.navigateByUrl.mockResolvedValueOnce(false);
    await fixture.componentInstance.handleSubmit();
    expect(getState(store)).toEqual(CASES_CREATE_CASEFILE_STATE);
    expect(saved.draft()).toBeNull();
    expect(saved.etag()).toBeNull();
    expect(saved.identity()).toBeNull();
    expect(saved.references()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/cases/draft/create-and-manage/tabs#rejected');
    expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    await fixture.componentInstance.handleSubmit();
    expect(draftNavigation.recordAllRejectedResubmission).toHaveBeenCalledTimes(2);
    expect(router.navigateByUrl).toHaveBeenCalledTimes(2);
    expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(TestBed.inject(GlobalStore).bannerError().error).not.toBe(true);
  });
  it('explains the existing Back reload path when a locked Submit is activated after earlier feedback cleared', async () => {
    const saved = seedAmendment();
    maintenance.replaceDraftCasefile.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    await fixture.componentInstance.handleSubmit();
    expect(saved.requiresReload()).toBe(true);
    const before = structuredClone(getState(store));
    const envelope = structuredClone(getState(saved));
    const global = TestBed.inject(GlobalStore);
    global.resetBannerError();
    const scroll = vi.mocked(TestBed.inject(UtilsService).scrollToTop);
    scroll.mockClear();
    fixture.detectChanges();
    const submit: HTMLButtonElement = fixture.nativeElement.querySelector('#create_casefile_review_submit');
    expect(submit.disabled).toBe(false);
    submit.click();
    await fixture.whenStable();
    expect(global.bannerError()).toMatchObject({
      error: true,
      title: 'There was a problem',
      message:
        'Select Back to reload the saved case before submitting again. Confirming the reload discards your unsaved corrections.',
    });
    expect(scroll).toHaveBeenCalledOnce();
    expect(getState(store)).toEqual(before);
    expect(getState(saved)).toEqual(envelope);
    expect(maintenance.replaceDraftCasefile).toHaveBeenCalledOnce();
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(maintenance.getDraftCasefile).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
  const approvalDecision = { decision: 'approve', targetStatus: 'PUBLISHING_PENDING' } as const;
  function decisionResponse(resolved = persisted(), status: 'PUBLISHING_PENDING' | 'REJECTED' = 'PUBLISHING_PENDING') {
    const body = structuredClone(resolved.draft);
    body.casefile_status = status;
    body.casefile_snapshot.respondent_account.respondent_name = 'Persisted Respondent';
    return new HttpResponse({ status: 200, body, headers: new HttpHeaders({ ETag: '"1"' }) });
  }

  it.each(['SUBMITTED', 'RESUBMITTED'] as const)('PATCHes an eligible %s approval once', async (status) => {
    const resolved = persisted();
    resolved.draft.casefile_status = status;
    loadReview(resolved);
    maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse(resolved)));
    fixture.detectChanges();
    decisionForm().form.controls.create_casefile_review_decision.setValue('approve');
    decisionForm().handleContinue();
    await fixture.whenStable();
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledExactlyOnceWith(
      17,
      { business_unit_id: 44, casefile_status: 'PUBLISHING_PENDING' },
      '"0"',
    );
    expect(draftNavigation.recordCheckerDecision).toHaveBeenCalledExactlyOnceWith({
      identity: resolved.identity,
      draftCasefileId: 17,
      respondentName: 'Persisted Respondent',
      outcome: 'approved',
    });
    expect(router.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/cases/draft/check-and-validate/tabs#to-review');
    expect(maintenance.createDraftCasefile).not.toHaveBeenCalled();
    expect(maintenance.replaceDraftCasefile).not.toHaveBeenCalled();
  });

  it('PATCHes rejection with the exact accepted reason and preserves To review selection', async () => {
    const resolved = persisted();
    loadReview(resolved);
    const selected = { ...defaultCasesDraftNavigation('to-review', 'checker'), page: 3 };
    selection.set(selected);
    maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse(resolved, 'REJECTED')));
    await fixture.componentInstance.handleDecision({
      decision: 'reject',
      targetStatus: 'REJECTED',
      reason: '  Synthetic reason\nSecond line  ',
    });
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledExactlyOnceWith(
      17,
      {
        business_unit_id: 44,
        casefile_status: 'REJECTED',
        status_message: '  Synthetic reason\nSecond line  ',
      },
      '"0"',
    );
    expect(draftNavigation.recordCheckerDecision).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'rejected' }),
    );
    expect(draftNavigation.setSelection).toHaveBeenCalledWith(selected);
  });

  it.each(['accepted with cancelled navigation', 'unusable receipt'] as const)(
    'keeps Continue enabled without replay after %s',
    async (outcome) => {
      loadReview();
      const response = new Subject<HttpResponse<unknown>>();
      maintenance.patchDraftCasefile.mockReturnValue(response);
      router.navigateByUrl.mockResolvedValue(false);
      fixture.detectChanges();
      decisionForm().form.controls.create_casefile_review_decision.setValue('approve');
      const submit: HTMLButtonElement = fixture.nativeElement.querySelector('#create_casefile_review_continue');
      submit.click();
      fixture.detectChanges();
      expect(submit.disabled).toBe(false);
      expect(decisionForm().form.enabled).toBe(true);
      submit.click();
      expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
      expect(router.navigateByUrl).not.toHaveBeenCalled();

      response.next(outcome === 'unusable receipt' ? new HttpResponse({ status: 200 }) : decisionResponse());
      response.complete();
      await vi.waitFor(() => expect(fixture.componentInstance.busy()).toBe(false));
      fixture.detectChanges();
      expect(submit.disabled).toBe(false);
      expect(decisionForm().form.enabled).toBe(true);
      submit.click();
      expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
      expect(fixture.componentInstance.decisionLocked()).toBe(true);
      expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(outcome === 'unusable receipt');
      if (outcome === 'unusable receipt') {
        expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
        expect(router.navigateByUrl).not.toHaveBeenCalled();
      } else {
        expect(draftNavigation.recordCheckerDecision).toHaveBeenCalledOnce();
        expect(router.navigateByUrl).toHaveBeenCalledOnce();
      }
    },
  );

  it('blocks concurrent Continue, Delete and Back, then keeps completion latched', async () => {
    loadReview();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const first = fixture.componentInstance.handleDecision(approvalDecision);
    await fixture.componentInstance.handleDecision(approvalDecision);
    await fixture.componentInstance.handleDelete();
    fixture.componentInstance.handleBack();
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(fixture.componentInstance.submissionPending()).toBe(true);
    response.next(decisionResponse());
    response.complete();
    await first;
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
  });

  it('requires reload after a session outage blocks the checker decision PATCH', async () => {
    loadReview();
    const saved = TestBed.inject(CasesDraftCasefileStore);
    const etag = saved.etag();
    const error = new HttpErrorResponse({ status: 503, headers: new HttpHeaders({ 'X-Opal-Session': 'unavailable' }) });
    maintenance.patchDraftCasefile.mockReturnValue(throwError(() => error));
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(saved.requiresReload()).toBe(true);
    expect(saved.etag()).toBe(etag);
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
  });

  it.each([0, 409, 412, 503])('requires authoritative reload after HTTP %s', async (status) => {
    loadReview();
    maintenance.patchDraftCasefile.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(true);
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
  });

  it.each([400, 422])('allows explicit correction after definite validation rejection %s', async (status) => {
    loadReview();
    maintenance.patchDraftCasefile.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status })));
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(false);
    maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse()));
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledTimes(2);
  });

  it.each([EMPTY, of(new HttpResponse({ status: 200 }))])(
    'locks an empty/unusable receipt without success',
    async (response) => {
      loadReview();
      maintenance.patchDraftCasefile.mockReturnValue(response);
      await fixture.componentInstance.handleDecision(approvalDecision);
      expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(true);
      expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    },
  );

  it.each(['cancel', 'reject'] as const)('keeps the notice for Back after navigation %s', async (failure) => {
    loadReview();
    draftNavigation.clearCheckerDecision.mockClear();
    maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse()));
    if (failure === 'cancel') router.navigateByUrl.mockResolvedValue(false);
    else router.navigateByUrl.mockRejectedValue(new Error('Synthetic navigation failure'));
    await fixture.componentInstance.handleDecision(approvalDecision);
    await fixture.componentInstance.handleDecision(approvalDecision);
    await fixture.componentInstance.handleDelete();
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
    expect(draftNavigation.clearCheckerDecision).not.toHaveBeenCalled();
    expect(fixture.componentInstance.decisionLocked()).toBe(true);
    expect(fixture.componentInstance.busy()).toBe(false);
    expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
  });

  it.each(['accepted', 'validation rejected'] as const)(
    'retains the %s outcome after consecutive guard-rejected departures',
    async (outcome) => {
      loadReview();
      const response = new Subject<ReturnType<typeof decisionResponse>>();
      maintenance.patchDraftCasefile.mockReturnValue(response);
      const operation = fixture.componentInstance.handleDecision(approvalDecision);
      for (const id of [1, 2]) {
        router.events.next(new NavigationStart(id, '/other'));
        router.events.next(
          new NavigationCancel(id, '/other', 'Guard rejected', NavigationCancellationCode.GuardRejected),
        );
      }
      if (outcome === 'accepted') {
        response.next(decisionResponse());
        response.complete();
      } else response.error(new HttpErrorResponse({ status: 400 }));
      await operation;
      expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
      expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(false);
      if (outcome === 'accepted') {
        expect(draftNavigation.recordCheckerDecision).toHaveBeenCalledOnce();
        expect(router.navigateByUrl).toHaveBeenCalledOnce();
      } else {
        expect(fixture.componentInstance.decisionLocked()).toBe(false);
        expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
        expect(router.navigateByUrl).not.toHaveBeenCalled();
      }
    },
  );

  it('returns confirmed success after one blocked departure supersedes another', async () => {
    loadReview();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    router.events.next(new NavigationStart(1, '/first'));
    router.events.next(
      new NavigationCancel(1, '/first', 'Superseded', NavigationCancellationCode.SupersededByNewNavigation),
    );
    router.events.next(new NavigationStart(2, '/second'));
    router.events.next(new NavigationCancel(2, '/second', 'Guard rejected', NavigationCancellationCode.GuardRejected));
    response.next(decisionResponse());
    response.complete();
    await operation;
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
    expect(draftNavigation.recordCheckerDecision).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).toHaveBeenCalledOnce();
  });

  it('does not let an older guard cancellation forgive the current unresolved departure', async () => {
    loadReview();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    router.events.next(new NavigationStart(1, '/first'));
    router.events.next(new NavigationStart(2, '/second'));
    router.events.next(new NavigationCancel(1, '/first', 'Guard rejected', NavigationCancellationCode.GuardRejected));
    response.next(decisionResponse());
    response.complete();
    await operation;
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not forgive an earlier committed route change after a later guard cancellation', async () => {
    loadReview();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    router.events.next(new NavigationStart(1, '/review#changed'));
    router.events.next(new NavigationEnd(1, '/review#changed', '/review#changed'));
    router.events.next(new NavigationStart(2, '/other'));
    router.events.next(new NavigationCancel(2, '/other', 'Guard rejected', NavigationCancellationCode.GuardRejected));
    response.next(decisionResponse());
    response.complete();
    await operation;
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it.each([
    NavigationCancellationCode.Redirect,
    NavigationCancellationCode.NoDataFromResolver,
    NavigationCancellationCode.Aborted,
    undefined,
  ])('does not forgive a departure cancelled for reason %s', async (code) => {
    loadReview();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    router.events.next(new NavigationStart(1, '/other'));
    router.events.next(new NavigationCancel(1, '/other', 'Other cancellation', code));
    response.next(decisionResponse());
    response.complete();
    await operation;
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('retains unresolved-departure protection when navigation errors', async () => {
    loadReview();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    router.events.next(new NavigationStart(1, '/other'));
    router.events.next(new NavigationError(1, '/other', new Error('Synthetic navigation error')));
    response.next(decisionResponse());
    response.complete();
    await operation;
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not apply a completed guard cancellation to a later decision attempt', async () => {
    loadReview();
    router.events.next(new NavigationStart(1, '/other'));
    router.events.next(new NavigationCancel(1, '/other', 'Guard rejected', NavigationCancellationCode.GuardRejected));
    maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse()));
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(draftNavigation.recordCheckerDecision).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).toHaveBeenCalledOnce();
  });

  it.each(['first departure', 'replacement pending', 'replacement complete'] as const)(
    'suppresses the handoff after competing navigation: %s',
    async (departure) => {
      loadReview();
      const response = new Subject<ReturnType<typeof decisionResponse>>();
      maintenance.patchDraftCasefile.mockReturnValue(response);
      const operation = fixture.componentInstance.handleDecision(approvalDecision);
      router.events.next(new NavigationStart(1, '/other'));
      if (departure !== 'first departure') {
        router.events.next(
          new NavigationCancel(1, '/other', 'Superseded', NavigationCancellationCode.SupersededByNewNavigation),
        );
        router.events.next(new NavigationStart(2, '/replacement'));
        if (departure === 'replacement complete')
          router.events.next(new NavigationEnd(2, '/replacement', '/replacement'));
      }
      response.next(decisionResponse());
      response.complete();
      await operation;
      expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      await fixture.componentInstance.handleDecision(approvalDecision);
      expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
    },
  );

  it('does not revive an authority-invalidated attempt when the release returns', async () => {
    loadReview();
    fixture.detectChanges();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    featureFlags.set({ 'release-1c-rm-create-case-files': false });
    fixture.detectChanges();
    featureFlags.set({ 'release-1c-rm-create-case-files': true });
    fixture.detectChanges();
    response.next(decisionResponse());
    response.complete();
    await operation;
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(true);
  });

  it('leaves a newly resolved entry usable when the previous callback arrives', async () => {
    loadReview();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    loadReview(persisted());
    response.next(decisionResponse());
    response.complete();
    await operation;
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    expect(fixture.componentInstance.decisionLocked()).toBe(false);
    expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(false);
  });

  const returnDecisions: CasesDraftCasefileDecision[] = [
    { decision: 'approve', targetStatus: 'PUBLISHING_PENDING' },
    { decision: 'reject', targetStatus: 'REJECTED', reason: 'Synthetic rejection reason' },
  ];
  const returnFailures = returnDecisions.flatMap((decision) =>
    (['cancel', 'reject'] as const).map((failure) => ({ decision, failure })),
  );
  it.each(returnFailures)(
    'preserves API feedback after accepted $decision.decision and navigation $failure',
    async ({ decision, failure }) => {
      const resolved = persisted();
      loadReview(resolved);
      draftNavigation.clearCheckerDecision.mockClear();
      maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse(resolved, decision.targetStatus)));
      const global = TestBed.inject(GlobalStore);
      const expectedBanner = {
        ...GLOBAL_ERROR_STATE,
        error: true,
        title: 'Synthetic return failure',
        message: 'Synthetic return detail',
        operationId: 'SYNTHETIC-RETURN',
      };
      router.navigateByUrl.mockImplementationOnce(async () => {
        global.setBannerError(expectedBanner);
        if (failure === 'reject') throw new Error('Synthetic navigation failure');
        return false;
      });

      await fixture.componentInstance.handleDecision(decision);

      expect(global.bannerError()).toEqual(expectedBanner);
      expect(draftNavigation.recordCheckerDecision).toHaveBeenCalledOnce();
      expect(draftNavigation.clearCheckerDecision).not.toHaveBeenCalled();
      expect(fixture.componentInstance.decisionLocked()).toBe(true);
      expect(fixture.componentInstance.busy()).toBe(false);
      await fixture.componentInstance.handleDecision(decision);
      await fixture.componentInstance.handleDelete();
      expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
      expect(router.navigateByUrl).toHaveBeenCalledOnce();
    },
  );

  it.each(['draft', 'etag', 'missing result', 'destroy'] as const)(
    'suppresses a callback after %s changes',
    async (change) => {
      loadReview();
      const response = new Subject<ReturnType<typeof decisionResponse>>();
      maintenance.patchDraftCasefile.mockReturnValue(response);
      const operation = fixture.componentInstance.handleDecision(approvalDecision);
      const saved = TestBed.inject(CasesDraftCasefileStore);
      if (change === 'draft') saved.loadResolved(persisted());
      if (change === 'etag') saved.loadResolved(persisted({ etag: '"2"' }));
      if (change === 'missing result') routeData.next({});
      if (change === 'destroy') fixture.destroy();
      response.next(decisionResponse());
      response.complete();
      await operation;
      expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(saved.requiresReload()).toBe(false);
    },
  );

  it('does not release a newer decision lock when the old entry settles', async () => {
    loadReview();
    const firstResponse = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(firstResponse);
    const first = fixture.componentInstance.handleDecision(approvalDecision);
    const nextDraft = structuredClone(persisted().draft);
    nextDraft.draft_casefile_id = 18;
    const nextEntry = persisted({ draft: nextDraft });
    loadReview(nextEntry);
    const secondResponse = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(secondResponse);
    const second = fixture.componentInstance.handleDecision(approvalDecision);
    firstResponse.next(decisionResponse());
    firstResponse.complete();
    await first;
    expect(fixture.componentInstance.submissionPending()).toBe(true);
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    secondResponse.next(decisionResponse(nextEntry));
    secondResponse.complete();
    await second;
    expect(draftNavigation.recordCheckerDecision).toHaveBeenCalledWith(
      expect.objectContaining({ draftCasefileId: 18 }),
    );
    expect(fixture.componentInstance.submissionPending()).toBe(false);
  });
  it.each(['', '   ', 'x'.repeat(251)])('rejects an invalid raw checker reason before dispatch: %j', async (reason) => {
    loadReview();
    await fixture.componentInstance.handleDecision({ decision: 'reject', targetStatus: 'REJECTED', reason });
    expect(maintenance.patchDraftCasefile).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(fixture.componentInstance.submissionPending()).toBe(false);
    expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(false);
  });

  it.each(['draft ID', 'stored identity', 'empty ETag'] as const)(
    'requires a matching %s at the checker dispatch boundary',
    async (difference) => {
      loadReview();
      const replacement = persisted();
      if (difference === 'draft ID') replacement.draft.draft_casefile_id = 18;
      if (difference === 'stored identity') replacement.identity.submittedBy = 'BUU-OTHER-CHECKER';
      if (difference === 'empty ETag') replacement.etag = '';
      const saved = TestBed.inject(CasesDraftCasefileStore);
      saved.loadResolved(replacement);
      expect(fixture.componentInstance.reviewable()).toBe(true);
      await fixture.componentInstance.handleDecision(approvalDecision);
      expect(maintenance.patchDraftCasefile).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(saved.requiresReload()).toBe(false);
    },
  );

  it.each([false, true])(
    'keeps accepted completion locked when notice recording fails with existing banner=%s',
    async (existingBanner) => {
      loadReview();
      maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse()));
      const global = TestBed.inject(GlobalStore);
      const expectedBanner = {
        ...GLOBAL_ERROR_STATE,
        error: true,
        title: 'Synthetic existing error',
        message: 'Synthetic existing detail',
        operationId: 'SYNTHETIC-EXISTING',
      };
      draftNavigation.recordCheckerDecision.mockImplementationOnce(() => {
        if (existingBanner) global.setBannerError(expectedBanner);
        return false;
      });
      await fixture.componentInstance.handleDecision(approvalDecision);
      expect(global.bannerError().error).toBe(true);
      if (existingBanner) expect(global.bannerError()).toEqual(expectedBanner);
      else expect(global.bannerError().title).toBe('There was a problem');
      expect(fixture.componentInstance.decisionLocked()).toBe(true);
      expect(fixture.componentInstance.busy()).toBe(false);
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      await fixture.componentInstance.handleDecision(approvalDecision);
      await fixture.componentInstance.handleDelete();
      expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
    },
  );

  it('suppresses navigation-failure feedback after checker authority is lost during dashboard resolution', async () => {
    loadReview();
    fixture.detectChanges();
    maintenance.patchDraftCasefile.mockReturnValue(of(decisionResponse()));
    let finish!: (accepted: boolean) => void;
    router.navigateByUrl.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    );
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledOnce());
    featureFlags.set({ 'release-1c-rm-create-case-files': false });
    fixture.detectChanges();
    finish(false);
    await operation;
    expect(fixture.componentInstance.readable()).toBe(false);
    expect(TestBed.inject(GlobalStore).bannerError()).toEqual(GLOBAL_ERROR_STATE);
    expect(draftNavigation.clearCheckerDecision).toHaveBeenCalled();
    expect(fixture.componentInstance.decisionLocked()).toBe(true);
    expect(fixture.componentInstance.busy()).toBe(false);
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
  });

  it('preserves a replacement saved context when an old attempt loses authentication', async () => {
    loadReview();
    fixture.detectChanges();
    const response = new Subject<ReturnType<typeof decisionResponse>>();
    maintenance.patchDraftCasefile.mockReturnValue(response);
    const operation = fixture.componentInstance.handleDecision(approvalDecision);
    const replacement = persisted();
    replacement.draft.draft_casefile_id = 18;
    const saved = TestBed.inject(CasesDraftCasefileStore);
    saved.loadResolved(replacement);
    authenticated.set(false);
    fixture.detectChanges();
    response.next(decisionResponse());
    response.complete();
    await operation;
    expect(saved.draft()?.draft_casefile_id).toBe(18);
    expect(saved.requiresReload()).toBe(false);
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('locks a synchronous checker request failure without automatically repeating dispatch', async () => {
    loadReview();
    maintenance.patchDraftCasefile.mockImplementationOnce(() => {
      throw new Error('Synthetic dispatch failure');
    });
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    expect(TestBed.inject(CasesDraftCasefileStore).requiresReload()).toBe(true);
    expect(fixture.componentInstance.busy()).toBe(false);
    expect(draftNavigation.recordCheckerDecision).not.toHaveBeenCalled();
    await fixture.componentInstance.handleDecision(approvalDecision);
    expect(maintenance.patchDraftCasefile).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
