import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_EDIT_PARTY_MOCK as party } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { RespondentAccountChangeMapperService } from './respondent-account-change-mapper.service';

describe('Respondent complete replacement HTTP boundary', () => {
  let api: OpalMaintenanceService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), RespondentAccountChangeMapperService],
    });
    api = TestBed.inject(OpalMaintenanceService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  const url = `/opal-maintenance-service/respondent-accounts/${header.respondentAccountId}/respondent-account-party`;

  function request() {
    const mapper = TestBed.inject(RespondentAccountChangeMapperService);
    return mapper.toRequest(party, mapper.toFormData(party));
  }

  it('uses one path ID, PUT, stored-owner unit and the exact original token', async () => {
    const body = request();
    const result = firstValueFrom(api.replaceRespondentAccountParty(header, body, 'W/"opaque"'));
    const req = http.expectOne(url);
    expect(req.request.method).toBe('PUT');
    expect(req.request.params.keys()).toEqual([]);
    expect(req.request.headers.get('If-Match')).toBe('W/"opaque"');
    expect(req.request.headers.get('Business-Unit-Id')).toBe(String(header.businessUnitId));
    expect(req.request.body).toEqual(body);
    req.flush(party, { headers: { ETag: 'W/"saved"' } });
    expect((await result).headers.get('ETag')).toBe('W/"saved"');
  });

  it.each(['respondentAccountId', 'respondentAccountPartyId', 'partyId'] as const)(
    'acknowledges the write without decoding an unused response with a different %s',
    async (key) => {
      const result = firstValueFrom(api.replaceRespondentAccountParty(header, request(), 'token'));
      http.expectOne(url).flush({ ...party, [key]: party[key] + 1 });
      expect((await result).status).toBe(200);
    },
  );

  it.each([null, {}, party])('preserves HTTP success when fresh metadata must come from a read: %s', async (body) => {
    const result = firstValueFrom(api.replaceRespondentAccountParty(header, request(), 'token'));
    http.expectOne(url).flush(body, { status: 200, statusText: 'OK' });
    const response = await result;
    expect(response.status).toBe(200);
    expect(response.headers.get('ETag')).toBeNull();
  });

  it('refuses invalid write context before sending HTTP', () => {
    for (const id of [0, -1, Number.NaN])
      expect(() =>
        api.replaceRespondentAccountParty({ ...header, respondentAccountId: id }, request(), 'token'),
      ).toThrow();
    expect(() =>
      api.replaceRespondentAccountParty(header, { ...request(), partyId: header.partyId + 1 }, 'token'),
    ).toThrow();
    expect(() => api.replaceRespondentAccountParty(header, request(), '')).toThrow();
    http.expectNone(url);
  });

  it('normalises writable country IDs without requiring them on legacy reads', async () => {
    const result = firstValueFrom(
      api.getRespondentDetails(header.respondentAccountId, header.respondentAccountPartyId),
    );
    http
      .expectOne(url)
      .flush({ ...party, address: { ...party.address, countryId: '1' }, thirdParty: null, employment: undefined });
    expect((await result).body.address?.countryId).toBe(1);
  });
  it('rejects an invalid optional country ID on the party read without broadening summary validation', async () => {
    const result = firstValueFrom(
      api.getRespondentDetails(header.respondentAccountId, header.respondentAccountPartyId),
    );
    const failure = expect(result).rejects.toThrow('Invalid respondent account response');
    http.expectOne(url).flush({ ...party, address: { ...party.address, countryId: 'invalid' } });
    await failure;
  });
});
