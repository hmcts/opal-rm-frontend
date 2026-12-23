import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as details } from '../mocks/opal-maintenance-minor-creditor-details.mock';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header } from '../mocks/opal-maintenance-minor-creditor-account.mock';
import { OpalMaintenanceService } from '../opal-maintenance.service';
import { decodeMinorCreditorAccountDetails as decode } from './opal-maintenance-minor-creditor-details-response';
import { decodeMinorCreditorAccountHeader } from './opal-maintenance-minor-creditor-account-response';

const accountId = details.creditorAccountId;
const identity = { creditorAccountId: accountId, partyId: details.partyId };

describe('Minor Creditor full-details response boundary', () => {
  it('accepts the agreed synthetic payload without modifying it', () => {
    const original = structuredClone(details);
    expect(decode(original, accountId, identity)).toEqual(details);
    expect(original).toEqual(details);
  });

  it('normalises full-details string IDs and preserves all five address lines and Country', () => {
    const address = {
      lines: ['First', 'Second', 'Third', 'Fourth', 'Fifth'],
      postcode: '001',
      country: 'Synthetic country',
    };
    expect(
      decode(
        { ...details, creditorAccountId: String(accountId), partyId: String(identity.partyId), address },
        accountId,
        identity,
      ),
    ).toEqual({ ...details, address });
  });

  it.each([null, undefined, [], '', 1, false])('rejects a non-object payload %j', (value) => {
    expect(() => decode(value, accountId, identity)).toThrow('Invalid Minor creditor details response');
  });

  it.each([
    { creditorAccountId: accountId + 1 },
    { partyId: identity.partyId + 1 },
    { partyId: null },
    { partyId: 0 },
    { partyId: 'invalid' },
    { partyId: Number.MAX_SAFE_INTEGER + 1 },
    { creditorAccountId: null },
    { kind: 'unknown' },
    { name: null },
    { name: { surname: ' ' } },
    { name: { surname: 'Example', title: 1 } },
    { kind: 'organisation', name: { organisationName: '' } },
    { address: [] },
    { address: { lines: [1] } },
    { address: { postcode: 1 } },
    { address: { country: true } },
    { bank: null },
    { bank: undefined },
    { bank: [] },
    { bank: { type: null } },
    { bank: { type: 1 } },
    { bank: { type: 'Unknown' } },
    { bank: { type: { toString: () => 'UK bank account' } } },
    { bank: { type: 'UK bank account', details: [] } },
  ])('rejects malformed or mismatched fields %j', (changes) => {
    expect(() => decode({ ...details, ...changes }, accountId, identity)).toThrow(
      'Invalid Minor creditor details response',
    );
  });

  it('rejects a response for an expected account different from the route', () => {
    expect(() => decode(details, accountId, { ...identity, creditorAccountId: accountId + 1 })).toThrow();
  });

  it.each(['nameOnAccount', 'sortCode', 'accountNumber', 'paymentReference', 'bic', 'iban', 'bankName', 'branchCode'])(
    'rejects non-text bank field %s without exposing its value',
    (key) => {
      expect(() =>
        decode(
          { ...details, bank: { ...details.bank, details: { [key]: { sentinel: 'SYNTHETIC-PRIVATE' } } } },
          accountId,
          identity,
        ),
      ).toThrow('Invalid Minor creditor details response');
    },
  );

  it.each(['UK bank account', 'Non-UK bank account', 'None or not applicable'] as const)(
    'keeps %s separate from absent nested banking',
    (type) => {
      for (const nested of [undefined, null, {}, { nameOnAccount: null, paymentReference: '' }]) {
        const body = { ...details, bank: { type, details: nested } };
        expect(decode(body, accountId, identity).bank).toEqual(body.bank);
      }
    },
  );

  it('accepts organisation names and optional absent address fields', () => {
    const body = {
      ...details,
      kind: 'organisation',
      name: { organisationName: 'Synthetic organisation' },
      address: null,
    };
    expect(decode(body, accountId, identity).name).toEqual(body.name);
    expect(
      decode({ ...body, address: { lines: null, country: null, postcode: null } }, accountId, identity).address?.lines,
    ).toBeNull();
  });
});

describe('Minor Creditor Header party compatibility', () => {
  it.each([undefined, null, header.partyId, String(header.partyId)])(
    'accepts the approved optional Header party %j',
    (partyId) => {
      const decoded = decodeMinorCreditorAccountHeader({ ...header, partyId }, accountId);
      expect(decoded.partyId).toBe(partyId == null ? partyId : header.partyId);
    },
  );
  it('preserves a legacy Header that omits party identity entirely', () => {
    const legacy = { ...header };
    delete legacy.partyId;
    expect(decodeMinorCreditorAccountHeader(legacy, accountId)).toEqual(legacy);
    expect(decodeMinorCreditorAccountHeader(legacy, accountId)).not.toHaveProperty('partyId');
  });
  it.each([0, -1, '', '01', 'bad', 1.2, {}, [], true, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid provided party identity %j',
    (partyId) => {
      expect(() => decodeMinorCreditorAccountHeader({ ...header, partyId }, accountId)).toThrow(
        'Invalid Minor creditor account response',
      );
    },
  );
  it.each(['creditorAccountId', 'businessUnitId'] as const)('preserves the numeric-only Header %s boundary', (key) => {
    expect(() => decodeMinorCreditorAccountHeader({ ...header, [key]: String(header[key]) }, accountId)).toThrow();
  });
  it.each([null, [], false])('rejects a non-object Header %j', (value) => {
    expect(() => decodeMinorCreditorAccountHeader(value, accountId)).toThrow();
  });
});

describe('Minor Creditor details HTTP client', () => {
  let http: HttpTestingController;
  let service: OpalMaintenanceService;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(OpalMaintenanceService);
  });
  afterEach(() => http.verify());

  it('reads only the account path through Maintenance and retains opaque ETag and cache protections', async () => {
    const result = firstValueFrom(service.getMinorCreditorAccountDetails(accountId, identity));
    const request = http.expectOne('/opal-maintenance-service/minor-creditor-accounts/' + accountId);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys()).toEqual([]);
    expect(request.request.transferCache).toBe(false);
    expect(request.request.cache).toBe('no-store');
    request.flush(details, { headers: { ETag: '"opaque-etag"' } });
    await expect(result).resolves.toEqual({ body: details, etag: '"opaque-etag"' });
  });
  it('normalises the new Header party field at the service boundary', async () => {
    const result = firstValueFrom(service.getMinorCreditorAccountHeaderSummary(accountId));
    http
      .expectOne('/opal-maintenance-service/minor-creditor-accounts/' + accountId + '/header-summary')
      .flush({ ...header, partyId: String(header.partyId) });
    await expect(result).resolves.toEqual({ body: header, etag: null });
  });

  it('validates a Refresh candidate by account and shape before the parent matches its new Header', () => {
    const replacement = { ...details, partyId: details.partyId + 1 };
    expect(decode(replacement, details.creditorAccountId, null)).toEqual(replacement);
    expect(() =>
      decode({ ...replacement, creditorAccountId: details.creditorAccountId + 1 }, details.creditorAccountId, null),
    ).toThrow();
    expect(() => decode({ ...replacement, name: null }, details.creditorAccountId, null)).toThrow();
    expect(() => decode({ ...replacement, partyId: null }, details.creditorAccountId, null)).toThrow();
  });
});
