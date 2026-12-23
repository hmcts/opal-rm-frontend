import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  APPLICANT_ACCOUNT_HEADER_MOCK,
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import {
  MINOR_CREDITOR_ACCOUNT_HEADER_MOCK,
  MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { createAccountDetailsStore } from './with-account-details-reads';

const ApplicantStore = createAccountDetailsStore(() => {
  const service = inject(OpalMaintenanceService);
  return {
    header: (id) => service.getApplicantAccountHeaderSummary(id),
    summary: (id) => service.getApplicantAccountAtAGlance(id),
  };
});

const MinorCreditorStore = createAccountDetailsStore(() => {
  const service = inject(OpalMaintenanceService);
  return {
    header: (id) => service.getMinorCreditorAccountHeaderSummary(id),
    summary: (id) => service.getMinorCreditorAccountAtAGlance(id),
  };
});

describe('Account Details store isolation', () => {
  it('keeps a pending Applicant read when the Minor Creditor account changes', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AccountDetailsReadService,
        ApplicantStore,
        MinorCreditorStore,
      ],
    });
    const applicant = TestBed.inject(ApplicantStore);
    const creditor = TestBed.inject(MinorCreditorStore);
    const http = TestBed.inject(HttpTestingController);
    const id = APPLICANT_ACCOUNT_HEADER_MOCK.applicantAccountId;
    applicant.initialise({ accountId: id, header: { body: APPLICANT_ACCOUNT_HEADER_MOCK, etag: '"1"' } });
    applicant.selectTab(true);
    creditor.initialise({
      accountId: id,
      header: { body: { ...MINOR_CREDITOR_ACCOUNT_HEADER_MOCK, creditorAccountId: id }, etag: '"1"' },
    });
    creditor.selectTab(true);
    const applicantRead = http.expectOne(`/opal-maintenance-service/applicant-accounts/${id}/at-a-glance`);
    const previousCreditorRead = http.expectOne(`/opal-maintenance-service/minor-creditor-accounts/${id}/at-a-glance`);

    const creditorId = MINOR_CREDITOR_ACCOUNT_HEADER_MOCK.creditorAccountId;
    creditor.initialise({ accountId: creditorId, header: { body: MINOR_CREDITOR_ACCOUNT_HEADER_MOCK, etag: '"2"' } });
    creditor.selectTab(true);
    expect(previousCreditorRead.cancelled).toBe(true);
    http
      .expectOne(`/opal-maintenance-service/minor-creditor-accounts/${creditorId}/at-a-glance`)
      .flush(MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK);
    expect(creditor.summary().data?.body.creditorAccountId).toBe(creditorId);
    expect(applicant.busy()).toBe(true);
    applicantRead.flush(APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK);
    expect(applicant.summary().data?.body.applicantAccountId).toBe(id);
    http.verify();
  });
});
