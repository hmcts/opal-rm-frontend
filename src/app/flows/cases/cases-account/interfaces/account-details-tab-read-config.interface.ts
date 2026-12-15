import type { Observable } from 'rxjs';
import type { AccountDetailsRead } from '../services/account-details-read.service';
import type { AccountDetailsStore } from '../stores/with-account-details-reads';

export interface AccountDetailsTabReadConfig<Header, Identity, Details> {
  parent: Pick<
    AccountDetailsStore<Header, unknown>,
    'header' | 'registerTab' | 'markUnavailable' | 'observeTab' | 'dismissConfirmation'
  >;
  accountId(header: Header): number;
  capture(header: Header): Identity | null;
  matches(actual: Header | Details, expected: Identity): boolean;
  read(accountId: number, expected: Identity | null): Observable<AccountDetailsRead<Details>>;
}
