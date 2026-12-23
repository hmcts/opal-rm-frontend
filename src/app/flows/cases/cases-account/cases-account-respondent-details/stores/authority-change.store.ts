import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import type { AuthorityEditData } from '../../../components/cases-central-authority-form/interfaces/cases-central-authority-form-data.interface';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountEditor } from '../../stores/with-account-editor';
import type { AuthorityChangeEntry } from '../interfaces/authority-change-entry.interface';
import { AuthorityChangeMapperService } from '../services/authority-change-mapper.service';

export const AuthorityChangeStore = signalStore(
  withAccountEditor<AuthorityChangeEntry, AuthorityEditData>(() => {
    const maintenance = inject(OpalMaintenanceService);
    const mapper = inject(AuthorityChangeMapperService);
    return {
      write: (entry, form) =>
        maintenance.patchRespondentAccountAuthority(entry.header, mapper.toRequest(entry, form), entry.etag),
    };
  }),
);
