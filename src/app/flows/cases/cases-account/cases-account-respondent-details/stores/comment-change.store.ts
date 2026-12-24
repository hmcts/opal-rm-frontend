import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountEditor } from '../../stores/with-account-editor';
import type { CommentChangeEntry } from '../interfaces/comment-change-entry.interface';

export const CommentChangeStore = signalStore(
  withAccountEditor<CommentChangeEntry, string>(() => {
    const maintenance = inject(OpalMaintenanceService);
    return {
      write: ({ header, etag }, comment) =>
        maintenance.patchRespondentAccountCaseInformation(header, { account_comment: comment }, etag),
    };
  }),
);
