import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APPLICANT_ACCOUNT_HEADER_MOCK } from '../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK } from '../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { ApplicantAccountDetailsStore } from '../cases-account-applicant-details/stores/applicant-account-details.store';
import { MinorCreditorAccountDetailsStore } from '../cases-account-minor-creditor-details/stores/minor-creditor-account-details.store';
import { AccountDetailsReadService } from '../services/account-details-read.service';

describe('Account Details store isolation', () => {
  it('keeps a pending Applicant read when the Minor Creditor account changes', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AccountDetailsReadService,
        ApplicantAccountDetailsStore,
        MinorCreditorAccountDetailsStore,
      ],
    });
    const applicant = TestBed.inject(ApplicantAccountDetailsStore);
    const creditor = TestBed.inject(MinorCreditorAccountDetailsStore);
    const http = TestBed.inject(HttpTestingController);
    const id = APPLICANT_ACCOUNT_HEADER_MOCK.applicantAccountId;
    applicant.openNote(id);
    creditor.openNote(id);
    const applicantRead = http.expectOne(`/opal-maintenance-service/applicant-accounts/${id}/header-summary`);
    const previousCreditorRead = http.expectOne(
      `/opal-maintenance-service/minor-creditor-accounts/${id}/header-summary`,
    );

    const creditorId = MINOR_CREDITOR_ACCOUNT_HEADER_MOCK.creditorAccountId;
    creditor.openNote(creditorId);
    expect(previousCreditorRead.cancelled).toBe(true);
    http
      .expectOne(`/opal-maintenance-service/minor-creditor-accounts/${creditorId}/header-summary`)
      .flush(MINOR_CREDITOR_ACCOUNT_HEADER_MOCK);
    expect(creditor.header().data?.body.creditorAccountId).toBe(creditorId);
    expect(applicant.busy()).toBe(true);
    applicantRead.flush(APPLICANT_ACCOUNT_HEADER_MOCK);
    expect(applicant.header().data?.body.applicantAccountId).toBe(id);
    http.verify();
  });
});
