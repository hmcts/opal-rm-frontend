import type { AccountDetailsReadError } from '../services/account-details-read.service';

export type AccountEditorSetupResult<Entry> =
  | { status: 'ready'; entry: Omit<Entry, 'key'> }
  | { status: 'failed'; error: AccountDetailsReadError }
  | { status: 'unavailable' };
