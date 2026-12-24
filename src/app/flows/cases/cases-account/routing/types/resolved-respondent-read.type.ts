import type { AccountDetailsReadResult } from '../../services/account-details-read.service';

export type ResolvedRespondentRead<T> = Exclude<AccountDetailsReadResult<T>, { status: 'unavailable' }>;
