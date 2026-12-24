import type { Observable } from 'rxjs';

export interface AccountDetailsRouteLoad<T> {
  accountId: number;
  reads(atAGlance: boolean): Observable<T>;
}
