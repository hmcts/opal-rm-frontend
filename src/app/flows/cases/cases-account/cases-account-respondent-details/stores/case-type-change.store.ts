import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountEditor } from '../../stores/with-account-editor';
import type { CaseTypeChangeEntry } from '../interfaces/case-type-change-entry.interface';
import { isCaseType } from '../../cases-account-case-type-change/utils/case-type-selection';
import type { CaseType } from '../../cases-account-case-type-change/types/case-type.type';

export const CaseTypeChangeStore = signalStore(
  withAccountEditor<CaseTypeChangeEntry, CaseType>(() => {
    const maintenance = inject(OpalMaintenanceService);
    return {
      write(entry, choice) {
        if (!isCaseType(choice)) throw new Error('Invalid case type');
        return maintenance.patchRespondentAccountCaseInformation(entry.header, { case_type: choice }, entry.etag);
      },
    };
  }),
);
