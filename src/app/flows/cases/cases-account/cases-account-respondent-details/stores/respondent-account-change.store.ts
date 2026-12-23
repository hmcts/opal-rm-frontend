import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import type { ICasesRespondentDetailsFormData } from '../../../components/cases-respondent-details-form/interfaces/cases-respondent-details-form-data.interface';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountEditor } from '../../stores/with-account-editor';
import type { RespondentAccountChangeEntry } from '../interfaces/respondent-account-change-entry.interface';
import { RespondentAccountChangeMapperService } from '../services/respondent-account-change-mapper.service';
export const RespondentAccountChangeStore = signalStore(
  withAccountEditor<RespondentAccountChangeEntry, ICasesRespondentDetailsFormData>(() => {
    const maintenance = inject(OpalMaintenanceService);
    const mapper = inject(RespondentAccountChangeMapperService);
    return {
      write: (entry, form) =>
        maintenance.replaceRespondentAccountParty(
          entry.header,
          mapper.toRequest(entry.party.body, form),
          entry.party.etag!,
        ),
    };
  }),
);
