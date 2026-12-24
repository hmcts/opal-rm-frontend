import type { AccountNoteContext } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-note-request.interface';
import type { AccountNoteHeader } from '../routing/interfaces/account-note-header.interface';

export interface AccountNoteAddEntry extends AccountNoteHeader, AccountNoteContext {
  key: number;
  returnTab?: string;
}
