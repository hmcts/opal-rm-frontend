import { withoutHttpRetry } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK } from './mocks/opal-maintenance-minor-creditor-account.mock';
import { OpalMaintenanceService } from './opal-maintenance.service';

describe('Minor creditor amendment transport', () => {
  const header = { ...MINOR_CREDITOR_ACCOUNT_HEADER_MOCK, businessUnitId: 9 };
  const request = {
    minor_creditor_details: {
      party_id: '117510',
      party_details: {
        organisation: true,
        individual_details: null,
        organisation_details: { organisation_name: 'Test' },
      },
      address_details: {
        address_line_1: 'Test',
        address_line_2: null,
        address_line_3: null,
        address_line_4: null,
        address_line_5: null,
        postcode: null,
        country_id: '826',
      },
    },
  };
  let api: OpalMaintenanceService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(OpalMaintenanceService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends the complete group once for the owning unit and accepts an unchanged version', async () => {
    const response = firstValueFrom(api.patchMinorCreditorAccount(header, request, '"7"'));
    const patch = http.expectOne({ method: 'PATCH', url: '/opal-maintenance-service/minor-creditor-accounts/11751' });
    expect(patch.request.body).toEqual(request);
    expect(patch.request.headers.get('If-Match')).toBe('"7"');
    expect(patch.request.headers.get('Business-Unit-Id')).toBe('9');
    const retry = withoutHttpRetry();
    for (const key of retry.keys()) expect(patch.request.context.get(key)).toEqual(retry.get(key));
    patch.flush({}, { headers: { ETag: '"7"' } });
    expect((await response).headers.get('ETag')).toBe('"7"');
  });

  it('rejects a missing token or an invalid account or owner before HTTP', () => {
    const write = (overrides: Partial<Pick<typeof header, 'creditorAccountId' | 'businessUnitId'>>, token = '"7"') =>
      api.patchMinorCreditorAccount({ ...header, ...overrides }, request, token);
    expect(() => write({ creditorAccountId: 0 })).toThrow();
    expect(() => write({ businessUnitId: -1 })).toThrow();
    expect(() => write({}, ' ')).toThrow();
  });

  const organisation = { ...header, kind: 'organisation', name: { organisationName: 'Test' } } as const;

  it('preserves the recoverable correction returned for an organisation changing to an individual', async () => {
    const conversion = {
      minor_creditor_details: {
        ...request.minor_creditor_details,
        party_details: {
          organisation: false,
          individual_details: { title: null, forenames: 'First', surname: 'Last' },
          organisation_details: null,
        },
      },
    };
    const problem = { retriable: true, detail: 'Select Organisation and save again.' };
    const result = firstValueFrom(api.patchMinorCreditorAccount(organisation, conversion, '"7"'));
    http.expectOne({ method: 'PATCH' }).flush(problem, { status: 400, statusText: 'Bad Request' });
    await expect(result).rejects.toMatchObject({ status: 400, error: problem });
  });

  it.each([
    { original: organisation, status: 400, retriable: false },
    { original: header, status: 400, retriable: false },
    { original: header, status: 400, retriable: true },
    { original: header, status: 403, retriable: false },
    { original: header, status: 409, retriable: false },
    { original: header, status: 500, retriable: false },
  ])(
    'preserves normal handling for $original.kind to organisation, $status, retriable $retriable',
    async ({ original, status, retriable }) => {
      const result = firstValueFrom(api.patchMinorCreditorAccount(original, request, '"7"'));
      http.expectOne({ method: 'PATCH' }).flush({ retriable }, { status, statusText: 'Rejected' });
      await expect(result).rejects.toMatchObject({ status, error: { retriable } });
    },
  );
});
