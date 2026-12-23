import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import type { ICasesMinorCreditorFormData } from '../../../components/cases-minor-creditor-details-form/interfaces/cases-minor-creditor-form-data.interface';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountEditor } from '../../stores/with-account-editor';
import { MinorCreditorAccountChangeMapperService } from '../services/minor-creditor-account-change-mapper.service';
import type { MinorCreditorAccountChangeEntry } from '../types/minor-creditor-account-change-entry.type';

export const MinorCreditorAccountChangeStore = signalStore(
  withAccountEditor<MinorCreditorAccountChangeEntry, ICasesMinorCreditorFormData>(() => {
    const maintenance = inject(OpalMaintenanceService);
    const mapper = inject(MinorCreditorAccountChangeMapperService);
    return {
      write: (entry, form) =>
        maintenance.patchMinorCreditorAccount(entry.header, mapper.toRequest(entry, form), entry.etag),
    };
  }),
);
