import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { httpRetryInterceptor, withoutHttpRetry } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK } from './mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from './opal-maintenance.service';

describe('Respondent case information PATCH', () => {
  const header = { ...RESPONDENT_ACCOUNT_HEADER_MOCK, businessUnitId: 9 };
  const url = '/opal-maintenance-service/respondent-accounts/11748';
  const body = { case_type: 'REMO Out (CMS)' } as const;
  let http: HttpTestingController;
  let api: OpalMaintenanceService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([httpRetryInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(OpalMaintenanceService);
  });
  afterEach(() => http.verify());

  it.each([200, 204])('sends only the selected type with the original version and accepts %s', async (status) => {
    const response = firstValueFrom(api.patchRespondentAccountCaseInformation(header, body, '"7"'));
    const patch = http.expectOne({ method: 'PATCH', url });
    expect(patch.request.body).toEqual({ case_type: 'REMO Out (CMS)' });
    expect(patch.request.headers.get('If-Match')).toBe('"7"');
    expect(patch.request.headers.get('Business-Unit-Id')).toBe('9');
    const context = withoutHttpRetry();
    for (const key of context.keys()) expect(patch.request.context.get(key)).toEqual(context.get(key));
    patch.flush(status === 204 ? null : { case_type: body.case_type }, { status, statusText: 'OK' });
    expect((await response).status).toBe(status);
  });

  it('preserves a weak token verbatim even when the server rejects it', async () => {
    const response = firstValueFrom(api.patchRespondentAccountCaseInformation(header, body, 'W/"7"'));
    const request = http.expectOne(url);
    expect(request.request.headers.get('If-Match')).toBe('W/"7"');
    request.flush(null, { status: 400, statusText: 'Bad Request' });
    await expect(response).rejects.toMatchObject({ status: 400 });
  });

  it.each([408, 503])('never automatically retries a failed write after %s', async (status) => {
    const response = firstValueFrom(api.patchRespondentAccountCaseInformation(header, body, '"7"'));
    http.expectOne(url).flush(null, { status, statusText: 'Unavailable' });
    await expect(response).rejects.toMatchObject({ status });
    http.expectNone(url);
  });

  it('blocks an invalid context before sending a request', () => {
    for (const invalid of [
      { ...header, respondentAccountId: 0 },
      { ...header, businessUnitId: -1 },
    ]) {
      expect(() => api.patchRespondentAccountCaseInformation(invalid, body, '"7"')).toThrow();
    }
    expect(() => api.patchRespondentAccountCaseInformation(header, body, '   ')).toThrow();
    http.expectNone(url);
  });
});
