import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountEditor } from '../../stores/with-account-editor';
import type { ApplicantAccountChangeEntry } from '../types/applicant-account-change-entry.type';
import type { ApplicantAccountChangeForm } from '../types/applicant-account-change-form.type';
import { ApplicantAccountChangeMapperService } from '../services/applicant-account-change-mapper.service';
export const ApplicantAccountChangeStore = signalStore(
  withAccountEditor<ApplicantAccountChangeEntry, ApplicantAccountChangeForm>(() => {
    const maintenance = inject(OpalMaintenanceService);
    const mapper = inject(ApplicantAccountChangeMapperService);
    return {
      write: (entry, form) =>
        maintenance.patchApplicantAccount(
          entry.header,
          mapper.toRequest(entry.details.body, form),
          entry.details.etag!,
        ),
    };
  }),
);
