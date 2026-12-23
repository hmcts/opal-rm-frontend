import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { expect, it } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from './mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from './opal-maintenance.service';

it.each(['First line\nSecond line', ''])('sends only the resulting account comment for %j', async (account_comment) => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const service = TestBed.inject(OpalMaintenanceService);
  const result = firstValueFrom(
    service.patchRespondentAccountCaseInformation({ ...header, businessUnitId: 9 }, { account_comment }, '"7"'),
  );
  const patch = http.expectOne({ method: 'PATCH', url: '/opal-maintenance-service/respondent-accounts/11748' });
  expect(patch.request.body).toStrictEqual({ account_comment });
  expect(patch.request.headers.get('If-Match')).toBe('"7"');
  expect(patch.request.headers.get('Business-Unit-Id')).toBe('9');
  patch.flush({ respondent_account_id: '11748', version_number: 8, account_comment }, { headers: { ETag: '"8"' } });
  expect((await result).status).toBe(200);
  http.verify();
});
