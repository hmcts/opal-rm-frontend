import type {
  AccountNoteContext,
  AccountNoteRequest,
} from './interfaces/opal-maintenance-account-note-request.interface';
import type { MinorCreditorAccountPatchRequest } from './interfaces/opal-maintenance-minor-creditor-patch.interface';
import {
  isPositiveId,
  isNonBlankString,
  isRecord,
  isUsableResultOption,
} from './utils/opal-maintenance-response-guards';
import type { RespondentCaseInformationPatch } from './types/opal-maintenance-respondent-case-information-patch.type';
import type { AuthorityPatchRequest } from './interfaces/opal-maintenance-authority-patch-request.interface';
import type { ApplicantAccountPatchRequest } from './interfaces/opal-maintenance-applicant-patch-request.interface';
import type { RespondentPartyReplaceRequest } from './interfaces/opal-maintenance-respondent-party-replace-request.interface';
import type { MinorCreditorAccountDetails } from './interfaces/opal-maintenance-minor-creditor-details.interface';
import type { MinorCreditorAccountIdentity } from './interfaces/opal-maintenance-minor-creditor-identity.interface';
import { decodeMinorCreditorAccountDetails } from './utils/opal-maintenance-minor-creditor-details-response';
import type { RespondentAccountAuthority } from './interfaces/opal-maintenance-respondent-authority.interface';
import {
  isRespondentAccountAuthority,
  normaliseRespondentAuthorityIds,
} from './utils/opal-maintenance-respondent-authority-response';
import { OPAL_MAINTENANCE_CREDITOR_ACCOUNT_LABELS } from './constants/opal-maintenance-creditor-account-labels.constant';
import type { ApplicantAccountDetails } from './interfaces/opal-maintenance-applicant-details.interface';
import type { ApplicantAccountIdentity } from './interfaces/opal-maintenance-applicant-identity.interface';
import { decodeApplicantAccountDetails } from './utils/opal-maintenance-applicant-details-response';
import type {
  MajorCreditorAccountAtAGlance,
  MajorCreditorAccountHeaderSummary,
} from './interfaces/opal-maintenance-major-creditor-account.interface';
import {
  isMajorCreditorAccountAtAGlance,
  isMajorCreditorAccountHeader,
} from './utils/opal-maintenance-major-creditor-account-response';
import type {
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountAtAGlance,
} from './interfaces/opal-maintenance-minor-creditor-account.interface';
import {
  decodeMinorCreditorAccountHeader,
  isMinorCreditorAccountAtAGlance,
} from './utils/opal-maintenance-minor-creditor-account-response';
import type { AccountDetailsRead } from './interfaces/opal-maintenance-account-read.interface';
import type {
  ApplicantAccountHeaderSummary,
  ApplicantAccountAtAGlance,
  ApplicantAccountRead,
} from './interfaces/opal-maintenance-applicant-account.interface';
import {
  normaliseApplicantAccountIds,
  isApplicantAccountHeader,
  isApplicantAccountAtAGlance,
} from './utils/opal-maintenance-applicant-account-response';
import type { IOpalMaintenanceDraftCasefileReplaceRequest } from './interfaces/opal-maintenance-draft-casefile-replace-request.interface';
import type { IOpalMaintenanceDraftCasefilePatchRequest } from './interfaces/opal-maintenance-draft-casefile-patch-request.interface';
import { decodeDraftCasefileDetail } from './utils/opal-maintenance-draft-casefile-detail';
import type { IOpalMaintenanceDraftCasefileDetail } from './interfaces/opal-maintenance-draft-casefile-detail.interface';
import type { IOpalMaintenanceDraftCasefileListParams } from './interfaces/opal-maintenance-draft-casefile-list-params.interface';
import type { IOpalMaintenanceDraftCasefileListResponse } from './interfaces/opal-maintenance-draft-casefile-list-response.interface';
import type { IOpalMaintenanceDraftCasefileCountResponse } from './interfaces/opal-maintenance-draft-casefile-count-response.interface';
import { decodeDraftCasefileCount, decodeDraftCasefileList } from './utils/opal-maintenance-draft-casefile-response';
import type { IOpalMaintenanceDraftCasefileRequest } from './interfaces/opal-maintenance-draft-casefile-request.interface';
import type { IOpalMaintenanceDraftCasefileResponse } from './interfaces/opal-maintenance-draft-casefile-response.interface';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject, OnDestroy } from '@angular/core';
import { withHttpRetry, withoutHttpRetry } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { watchState } from '@ngrx/signals';
import { OPAL_MAINTENANCE_CACHE_DEFAULTS } from './constants/opal-maintenance-cache-defaults.constant';
import { defer, EMPTY, finalize, map, of, Observable, shareReplay, tap } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
  RespondentAccountRead,
} from './interfaces/opal-maintenance-respondent-account.interface';
import {
  isRespondentAccountAtAGlance,
  isRespondentAccountHeaderSummary,
  isRespondentAccountParty,
  normaliseRespondentPartyIds,
} from './utils/opal-maintenance-respondent-account-response';
import type { IOpalMaintenanceApplicationReferenceDataResponse } from './interfaces/opal-maintenance-application-reference-data-response.interface';
import type { IOpalMaintenanceCountryReferenceDataResponse } from './interfaces/opal-maintenance-country-reference-data-response.interface';
import type { IOpalMaintenanceMajorCreditorParams } from './interfaces/opal-maintenance-major-creditor-params.interface';
import type { IOpalMaintenanceMajorCreditorReferenceDataResponse } from './interfaces/opal-maintenance-major-creditor-reference-data-response.interface';
import type { IOpalMaintenanceResultDetail } from './interfaces/opal-maintenance-result-detail.interface';
import type { IOpalMaintenanceResultParams } from './interfaces/opal-maintenance-result-params.interface';
import type { IOpalMaintenanceResultReferenceDataResponse } from './interfaces/opal-maintenance-result-reference-data-response.interface';

@Injectable({ providedIn: 'root' })
export class OpalMaintenanceService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly countriesUrl = '/opal-maintenance-service/countries';
  private readonly majorCreditorsUrl = '/opal-maintenance-service/major-creditors';
  private cache = structuredClone(OPAL_MAINTENANCE_CACHE_DEFAULTS);
  private destroyed = false;

  public constructor() {
    let previous: number | null | undefined;
    watchState(inject(GlobalStore), ({ authenticated, userState }) => {
      const identity = authenticated && userState?.status === 'active' ? (userState.user_id ?? null) : null;
      if (previous !== undefined && previous !== identity) this.clearAllCaches();
      previous = identity;
    });
  }

  private accountWriteOptions(businessUnitId: number, etag: string) {
    return {
      observe: 'response' as const,
      headers: { 'If-Match': etag, 'Business-Unit-Id': String(businessUnitId) },
      context: withoutHttpRetry(),
    };
  }

  private majorCreditorParams(params: IOpalMaintenanceMajorCreditorParams): HttpParams {
    let httpParams = new HttpParams().set('business_unit_id', params.business_unit_id);
    if (params.central_authority !== undefined) {
      httpParams = httpParams.set('central_authority', params.central_authority);
    }
    if (params.active !== undefined) {
      httpParams = httpParams.set('active', params.active);
    }

    return httpParams;
  }

  private readAccountResource<T>(
    collection: keyof typeof OPAL_MAINTENANCE_CREDITOR_ACCOUNT_LABELS,
    id: number,
    resource: string | null,
    decode: (body: unknown, id: number) => T,
  ): Observable<AccountDetailsRead<T>> {
    const label = OPAL_MAINTENANCE_CREDITOR_ACCOUNT_LABELS[collection];
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error(`Invalid ${label} account ID`);
    const suffix = resource === null ? '' : '/' + resource;
    return this.http
      .get<unknown>(`/opal-maintenance-service/${collection}/${id}${suffix}`, {
        observe: 'response',
        cache: 'no-store',
        context: withHttpRetry({ retryCount: 1 }),
        transferCache: false,
      })
      .pipe(map(({ body, headers }) => ({ body: decode(body, id), etag: this.extractEtagVersion(headers) })));
  }

  private readCreditorAccount<T>(
    collection: keyof typeof OPAL_MAINTENANCE_CREDITOR_ACCOUNT_LABELS,
    id: number,
    resource: string,
    isValid: (body: unknown, id: number) => body is T,
  ): Observable<AccountDetailsRead<T>> {
    return this.readAccountResource(collection, id, resource, (value, accountId) => {
      const body = collection === 'applicant-accounts' ? normaliseApplicantAccountIds(value) : value;
      if (!isValid(body, accountId)) {
        const label = OPAL_MAINTENANCE_CREDITOR_ACCOUNT_LABELS[collection];
        throw new Error(`Invalid ${label} account response`);
      }
      return body;
    });
  }

  /** Preserves the provider's opaque version for subsequent If-Match requests. */
  private extractEtagVersion(headers: HttpResponse<unknown>['headers']): string | null {
    const etag = headers.get('ETag') ?? headers.get('Etag');
    if (!etag) return null;
    return etag;
  }

  private draftQuery(params: IOpalMaintenanceDraftCasefileListParams): HttpParams {
    let query = new HttpParams()
      .set('business_unit_id', params.business_unit_id)
      .set('casefile_status', params.casefile_status);
    if (params.not_submitted_by !== undefined) query = query.set('not_submitted_by', params.not_submitted_by);
    else query = query.set('submitted_by', params.submitted_by);
    if (params.casefile_status_from_date !== undefined) {
      query = query.set('casefile_status_from_date', params.casefile_status_from_date);
    }
    if (params.casefile_status_to_date !== undefined) {
      query = query.set('casefile_status_to_date', params.casefile_status_to_date);
    }
    return query;
  }

  private hasReferenceData(response: { refData: unknown[] }): boolean {
    return isRecord(response) && Array.isArray(response.refData) && response.refData.length > 0;
  }

  /** The handle stays stable even when a take(1) subscriber leaves before HTTP completes. */
  private cacheRequest<TKey, TResponse>(
    entries: () => Map<TKey, Observable<TResponse>>,
    key: TKey,
    refresh: boolean,
    get: () => Observable<TResponse>,
    retain: (response: TResponse) => boolean,
  ): Observable<TResponse> {
    const cache = entries();
    const current = cache.get(key);
    if (!refresh && current) return current;

    let settled: { value: TResponse } | undefined;
    const evictPending = () => {
      if (!settled && cache.get(key) === handle) cache.delete(key);
    };
    const pending = defer(get).pipe(
      tap({
        next: (value) => {
          if (cache.get(key) !== handle) return;
          if (retain(value)) settled = { value };
          else cache.delete(key);
        },
        error: evictPending,
        complete: evictPending,
      }),
      finalize(evictPending),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

    const handle: Observable<TResponse> = defer(() => {
      if (this.destroyed) return EMPTY;
      // A retained handle can outlive a refresh, cancellation or even its session.
      if (cache.get(key) !== handle) return this.cacheRequest(entries, key, false, get, retain);
      return settled ? of(settled.value) : pending;
    });
    cache.set(key, handle);
    return handle;
  }

  private readRespondentAccount<T>(
    accountId: number,
    resource: 'header-summary' | 'at-a-glance' | 'respondent-account-party' | 'authority',
    isValidBody: (body: unknown, accountId: number) => body is T,
  ): Observable<RespondentAccountRead<T>> {
    if (!Number.isSafeInteger(accountId) || accountId < 1) throw new Error('Invalid respondent account identifier');

    return this.http
      .get<unknown>(`/opal-maintenance-service/respondent-accounts/${accountId}/${resource}`, {
        observe: 'response',
        cache: 'no-store',
        context: withHttpRetry({ retryCount: 1 }),
        transferCache: false,
      })
      .pipe(
        map(({ body, headers }) => {
          if (resource === 'respondent-account-party') body = normaliseRespondentPartyIds(body);
          if (resource === 'authority') body = normaliseRespondentAuthorityIds(body);
          if (!isValidBody(body, accountId)) throw new Error('Invalid respondent account response');
          return { body, etag: this.extractEtagVersion(headers) };
        }),
      );
  }

  public ngOnDestroy(): void {
    this.destroyed = true;
    this.clearAllCaches();
  }

  /** Detach pending reads as well as completed entries. Existing subscribers keep their source. */
  public clearReferenceDataCaches(): void {
    for (const entries of Object.values(this.cache)) entries.clear();
    this.cache = structuredClone(OPAL_MAINTENANCE_CACHE_DEFAULTS);
  }

  public clearAllCaches(): void {
    this.clearReferenceDataCaches();
  }

  /** Cases can reject a matching Result whose metadata it cannot interpret. */
  public evictResultIfCurrent(resultId: string, rejectedHandle: Observable<IOpalMaintenanceResultDetail | null>): void {
    if (this.cache.result.get(resultId) === rejectedHandle) this.cache.result.delete(resultId);
  }

  public addAccountNote(
    { accountId, recordType, businessUnitId, etag }: AccountNoteContext,
    text: string,
  ): Observable<HttpResponse<unknown>> {
    if (!isPositiveId(accountId) || !isPositiveId(businessUnitId) || !isNonBlankString(etag)) {
      throw new Error('Invalid account note context');
    }
    const body: AccountNoteRequest = {
      note: { record_type: recordType, record_id: String(accountId), note_type: 'NT', note_text: text },
    };
    return this.http.post<unknown>(
      '/opal-maintenance-service/notes',
      body,
      this.accountWriteOptions(businessUnitId, etag),
    );
  }

  /** Replaces the saved aggregate once using its opaque GET version. */
  public replaceDraftCasefile(
    id: number,
    request: IOpalMaintenanceDraftCasefileReplaceRequest,
    etag: string,
  ): Observable<HttpResponse<IOpalMaintenanceDraftCasefileDetail>> {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid draft casefile identifier');
    if (!etag) throw new Error('Unusable saved casefile version');
    return this.http.put<IOpalMaintenanceDraftCasefileDetail>(
      '/opal-maintenance-service/draft-casefiles/' + id,
      request,
      { observe: 'response', headers: { 'If-Match': etag }, context: withoutHttpRetry() },
    );
  }

  /** Applies a checker decision once using the opaque saved version. */
  public patchDraftCasefile(
    id: number,
    request: IOpalMaintenanceDraftCasefilePatchRequest,
    etag: string,
  ): Observable<HttpResponse<IOpalMaintenanceDraftCasefileDetail>> {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid draft casefile identifier');
    if (!etag) throw new Error('Unusable saved casefile version');
    return this.http.patch<IOpalMaintenanceDraftCasefileDetail>(
      '/opal-maintenance-service/draft-casefiles/' + id,
      request,
      { observe: 'response', headers: { 'If-Match': etag }, context: withoutHttpRetry() },
    );
  }

  /** Loads a selected persisted resource without retries, transfer-cache reuse or fabricated version values. */
  public getDraftCasefile(id: number): Observable<{ draft: IOpalMaintenanceDraftCasefileDetail; etag: string }> {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid draft casefile identifier');
    return this.http
      .get<unknown>(`/opal-maintenance-service/draft-casefiles/${id}`, {
        observe: 'response',
        context: withoutHttpRetry(),
        transferCache: false,
      })
      .pipe(map((response) => decodeDraftCasefileDetail(response.body, this.extractEtagVersion(response.headers), id)));
  }

  /** Loads the account header and its unmodified HTTP version, with one eligible transport retry. */
  public getApplicantAccountHeaderSummary(id: number): Observable<ApplicantAccountRead<ApplicantAccountHeaderSummary>> {
    return this.readCreditorAccount('applicant-accounts', id, 'header-summary', isApplicantAccountHeader);
  }

  public getApplicantAccountDetails(
    id: number,
    expected: ApplicantAccountIdentity | null,
  ): Observable<AccountDetailsRead<ApplicantAccountDetails>> {
    return this.readAccountResource('applicant-accounts', id, null, (body, accountId) =>
      decodeApplicantAccountDetails(body, accountId, expected),
    );
  }

  public patchRespondentAccountAuthority(
    header: RespondentAccountHeaderSummary,
    request: AuthorityPatchRequest,
    etag: string,
  ): Observable<HttpResponse<unknown>> {
    return this.patchRespondentAccountCaseInformation(header, request, etag);
  }

  public patchRespondentAccountCaseInformation(
    header: RespondentAccountHeaderSummary,
    request: RespondentCaseInformationPatch,
    etag: string,
  ): Observable<HttpResponse<unknown>> {
    const { respondentAccountId, businessUnitId } = header;
    if (![respondentAccountId, businessUnitId].every((id) => Number.isSafeInteger(id) && id > 0) || !etag.trim()) {
      throw new Error('Invalid Respondent account patch context');
    }
    return this.http.patch<unknown>(
      `/opal-maintenance-service/respondent-accounts/${respondentAccountId}`,
      request,
      this.accountWriteOptions(businessUnitId, etag),
    );
  }

  public patchApplicantAccount(
    header: ApplicantAccountHeaderSummary,
    request: ApplicantAccountPatchRequest,
    etag: string,
  ): Observable<HttpResponse<unknown>> {
    if (!Number.isSafeInteger(header.applicantAccountId) || header.applicantAccountId < 1 || !etag.trim())
      throw new Error('Invalid Applicant patch context');
    return this.http.patch<unknown>(
      `/opal-maintenance-service/applicant-accounts/${header.applicantAccountId}`,
      request,
      this.accountWriteOptions(header.businessUnitId, etag),
    );
  }

  public getApplicantAccountAtAGlance(id: number): Observable<ApplicantAccountRead<ApplicantAccountAtAGlance>> {
    return this.readCreditorAccount('applicant-accounts', id, 'at-a-glance', isApplicantAccountAtAGlance);
  }

  public getMinorCreditorAccountHeaderSummary(
    id: number,
  ): Observable<AccountDetailsRead<MinorCreditorAccountHeaderSummary>> {
    return this.readAccountResource('minor-creditor-accounts', id, 'header-summary', decodeMinorCreditorAccountHeader);
  }

  public getMinorCreditorAccountDetails(
    id: number,
    expected: MinorCreditorAccountIdentity | null,
  ): Observable<AccountDetailsRead<MinorCreditorAccountDetails>> {
    return this.readAccountResource('minor-creditor-accounts', id, null, (body, accountId) =>
      decodeMinorCreditorAccountDetails(body, accountId, expected),
    );
  }

  public patchMinorCreditorAccount(
    header: MinorCreditorAccountHeaderSummary,
    request: MinorCreditorAccountPatchRequest,
    etag: string,
  ): Observable<HttpResponse<unknown>> {
    const { creditorAccountId, businessUnitId } = header;
    if (!isPositiveId(creditorAccountId) || !isPositiveId(businessUnitId) || !isNonBlankString(etag)) {
      throw new Error('Invalid Minor creditor patch context');
    }
    return this.http.patch<unknown>(
      `/opal-maintenance-service/minor-creditor-accounts/${creditorAccountId}`,
      request,
      this.accountWriteOptions(businessUnitId, etag),
    );
  }

  public getMinorCreditorAccountAtAGlance(id: number): Observable<AccountDetailsRead<MinorCreditorAccountAtAGlance>> {
    return this.readCreditorAccount('minor-creditor-accounts', id, 'at-a-glance', isMinorCreditorAccountAtAGlance);
  }

  public getMajorCreditorAccountHeaderSummary(
    id: number,
  ): Observable<AccountDetailsRead<MajorCreditorAccountHeaderSummary>> {
    return this.readCreditorAccount('major-creditor-accounts', id, 'header-summary', isMajorCreditorAccountHeader);
  }

  public getMajorCreditorAccountAtAGlance(id: number): Observable<AccountDetailsRead<MajorCreditorAccountAtAGlance>> {
    return this.readCreditorAccount('major-creditor-accounts', id, 'at-a-glance', isMajorCreditorAccountAtAGlance);
  }

  public getRespondentAccountHeaderSummary(
    respondentAccountId: number,
  ): Observable<RespondentAccountRead<RespondentAccountHeaderSummary>> {
    return this.readRespondentAccount(respondentAccountId, 'header-summary', isRespondentAccountHeaderSummary);
  }

  /** Loads the summary and its unmodified HTTP version, with one eligible transport retry. */
  public getRespondentAccountAtAGlance(
    respondentAccountId: number,
  ): Observable<RespondentAccountRead<RespondentAccountAtAGlance>> {
    return this.readRespondentAccount(respondentAccountId, 'at-a-glance', isRespondentAccountAtAGlance);
  }

  public getAuthorityDetails(
    respondentAccountId: number,
  ): Observable<RespondentAccountRead<RespondentAccountAuthority>> {
    return this.readRespondentAccount(respondentAccountId, 'authority', isRespondentAccountAuthority);
  }

  /** Reads by account ID and verifies the returned association against the retained Header. */
  public getRespondentDetails(
    respondentAccountId: number,
    respondentAccountPartyId: number,
  ): Observable<RespondentAccountRead<RespondentAccountParty>> {
    if (!Number.isSafeInteger(respondentAccountPartyId) || respondentAccountPartyId < 1) {
      throw new Error('Invalid respondent account party identifier');
    }
    return this.readRespondentAccount(
      respondentAccountId,
      'respondent-account-party',
      (body, accountId): body is RespondentAccountParty =>
        isRespondentAccountParty(body, accountId, respondentAccountPartyId),
    );
  }

  /** Acknowledge the complete PUT once; validated follow-up reads establish the new editable context. */
  public replaceRespondentAccountParty(
    header: RespondentAccountHeaderSummary,
    request: RespondentPartyReplaceRequest,
    etag: string,
  ): Observable<HttpResponse<unknown>> {
    if (
      !Number.isSafeInteger(header.respondentAccountId) ||
      header.respondentAccountId < 1 ||
      request.partyId !== header.partyId ||
      !etag.trim()
    )
      throw new Error('Invalid respondent replacement context');
    return this.http.put<unknown>(
      `/opal-maintenance-service/respondent-accounts/${header.respondentAccountId}/respondent-account-party`,
      request,
      this.accountWriteOptions(header.businessUnitId, etag),
    );
  }

  public createDraftCasefile(
    request: IOpalMaintenanceDraftCasefileRequest,
  ): Observable<HttpResponse<IOpalMaintenanceDraftCasefileResponse>> {
    return this.http.post<IOpalMaintenanceDraftCasefileResponse>('/opal-maintenance-service/draft-casefiles', request, {
      observe: 'response',
      context: withoutHttpRetry(),
    });
  }

  /** Retrieves the complete selected collection without caching or automatic retries. */
  public getDraftCasefiles(
    params: IOpalMaintenanceDraftCasefileListParams,
  ): Observable<IOpalMaintenanceDraftCasefileListResponse> {
    return this.http
      .get<unknown>('/opal-maintenance-service/draft-casefiles', {
        params: this.draftQuery(params),
        context: withoutHttpRetry(),
      })
      .pipe(map(decodeDraftCasefileList));
  }

  /** Counts a scoped collection without fetching its summaries or retrying automatically. */
  public getDraftCasefileCount(
    params: IOpalMaintenanceDraftCasefileListParams,
  ): Observable<IOpalMaintenanceDraftCasefileCountResponse> {
    return this.http
      .get<unknown>('/opal-maintenance-service/draft-casefiles', {
        params: this.draftQuery(params).set('restrict', 'counts'),
        context: withoutHttpRetry(),
      })
      .pipe(map(decodeDraftCasefileCount));
  }

  /** Retains the inputter inclusion scope for existing callers. */
  public getRejectedDraftCasefileCount(identity: {
    businessUnitId: 44;
    submittedBy: string;
  }): Observable<IOpalMaintenanceDraftCasefileCountResponse> {
    return this.getDraftCasefileCount({
      business_unit_id: identity.businessUnitId,
      submitted_by: identity.submittedBy,
      casefile_status: 'REJECTED',
    });
  }

  public getMaintenanceApplications(
    active: boolean | null = true,
    refresh = false,
  ): Observable<IOpalMaintenanceApplicationReferenceDataResponse> {
    const group = 'Create Casefile';
    const params: Record<string, string | boolean> =
      active === null ? { application_group: group } : { application_group: group, active };
    return this.cacheRequest(
      () => this.cache.applications,
      JSON.stringify([group, active]),
      refresh,
      () =>
        this.http.get<IOpalMaintenanceApplicationReferenceDataResponse>(
          '/opal-maintenance-service/maintenance-applications',
          { params, context: withoutHttpRetry() },
        ),
      this.hasReferenceData,
    );
  }

  public getResults(
    params: IOpalMaintenanceResultParams,
    refresh = false,
  ): Observable<IOpalMaintenanceResultReferenceDataResponse> {
    const { order_term, active } = params;
    return this.cacheRequest(
      () => this.cache.results,
      JSON.stringify([order_term, active]),
      refresh,
      () =>
        this.http.get<IOpalMaintenanceResultReferenceDataResponse>('/opal-maintenance-service/results', {
          params: { order_term, active },
          context: withoutHttpRetry(),
        }),
      (response) => this.hasReferenceData(response) && response.refData.every(isUsableResultOption),
    );
  }

  public getResult(resultId: string, refresh = false): Observable<IOpalMaintenanceResultDetail | null> {
    return this.cacheRequest(
      () => this.cache.result,
      resultId,
      refresh,
      () =>
        this.http.get<IOpalMaintenanceResultDetail>(
          `/opal-maintenance-service/results/${encodeURIComponent(resultId)}`,
          { context: withoutHttpRetry() },
        ),
      (response) => isRecord(response) && response.result_id === resultId,
    );
  }

  public getCountries(
    active: boolean | null = true,
    refresh = false,
  ): Observable<IOpalMaintenanceCountryReferenceDataResponse> {
    return this.cacheRequest(
      () => this.cache.countries,
      active,
      refresh,
      () =>
        this.http.get<IOpalMaintenanceCountryReferenceDataResponse>(this.countriesUrl, {
          params: active === null ? {} : { active },
        }),
      this.hasReferenceData,
    );
  }

  public getCurrentCentralAuthorities(
    businessUnitId: number,
  ): Observable<IOpalMaintenanceMajorCreditorReferenceDataResponse> {
    return this.http.get<IOpalMaintenanceMajorCreditorReferenceDataResponse>(this.majorCreditorsUrl, {
      params: this.majorCreditorParams({ business_unit_id: businessUnitId, central_authority: true, active: true }),
      cache: 'no-store',
      transferCache: false,
    });
  }

  public getMajorCreditors(
    params: IOpalMaintenanceMajorCreditorParams,
    refresh = false,
  ): Observable<IOpalMaintenanceMajorCreditorReferenceDataResponse> {
    const { business_unit_id, central_authority, active } = params;
    return this.cacheRequest(
      () => this.cache.majorCreditors,
      JSON.stringify([business_unit_id, central_authority ?? null, active ?? null]),
      refresh,
      () =>
        this.http.get<IOpalMaintenanceMajorCreditorReferenceDataResponse>(this.majorCreditorsUrl, {
          params: this.majorCreditorParams({ business_unit_id, central_authority, active }),
        }),
      (response) =>
        this.hasReferenceData(response) &&
        response.refData.some(
          (record) =>
            isRecord(record) &&
            record.business_unit_id === business_unit_id &&
            (active === undefined || record.active === active) &&
            (central_authority === undefined || record.central_authority === central_authority) &&
            Number.isInteger(record.major_creditor_id) &&
            record.major_creditor_id > 0,
        ),
    );
  }
}
