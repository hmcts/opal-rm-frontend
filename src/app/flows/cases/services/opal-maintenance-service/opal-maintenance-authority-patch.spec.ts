import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK } from './mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from './opal-maintenance.service';

describe('Authority PATCH transport', () => {
  let http: HttpTestingController;
  let api: OpalMaintenanceService;
  const header = { ...RESPONDENT_ACCOUNT_HEADER_MOCK, businessUnitId: 9 };
  const request = { authority: { central_authority_id: '301', remo_reference: null, ca_reference: 'CA-001' } };
  const url = '/opal-maintenance-service/respondent-accounts/11748';

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(OpalMaintenanceService);
  });
  afterEach(() => http.verify());

  it('uses the Authority token verbatim and accepts a bodyless acknowledgement', async () => {
    const result = firstValueFrom(api.patchRespondentAccountAuthority(header, request, 'W/"12"'));
    const patch = http.expectOne({ url, method: 'PATCH' });
    expect(patch.request.body).toEqual(request);
    expect(patch.request.headers.get('If-Match')).toBe('W/"12"');
    expect(patch.request.headers.get('Business-Unit-Id')).toBe('9');
    patch.flush(null, { status: 204, statusText: 'No Content' });
    expect((await result).status).toBe(204);
  });

  it('refuses invalid IDs, units and missing versions before transport', () => {
    for (const invalid of [0, 1.2, Number.MAX_SAFE_INTEGER + 1]) {
      for (const field of ['respondentAccountId', 'businessUnitId']) {
        expect(() => api.patchRespondentAccountAuthority({ ...header, [field]: invalid }, request, '"12"')).toThrow();
      }
    }
    expect(() => api.patchRespondentAccountAuthority(header, request, '   ')).toThrow();
  });
});
