import type { AccountDetailsReadError } from '../services/account-details-read.service';
export interface AccountEditorState<Entry> {
  entry: Entry | null;
  pending: boolean;
  dirty: boolean;
  phase: 'editing' | 'saved' | 'terminal';
  error: AccountDetailsReadError | null;
  savedAccountId: number | null;
}
