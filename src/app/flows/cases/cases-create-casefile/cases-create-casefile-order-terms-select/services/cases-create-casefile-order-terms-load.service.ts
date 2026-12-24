import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { defer, finalize, map, Subscription, take, throwIfEmpty } from 'rxjs';
import { isUsableResultOption } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-response-guards';
import type { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import type { ICasesCreateCasefileOrderTermsLoadState } from '../interfaces/cases-create-casefile-order-terms-load-state.interface';

/** One activation's resource owner; resolver creates it and routed component disposes it. */
export class CasesCreateCasefileOrderTermsLoadService {
  private readonly current = signal<ICasesCreateCasefileOrderTermsLoadState>({
    status: 'loading',
    records: [],
    correlationReference: null,
  });
  private readonly subscriptions = new Subscription();
  private pending = false;
  private disposed = false;
  public readonly state = this.current.asReadonly();

  public constructor(private readonly service: Pick<OpalMaintenanceService, 'getResults'>) {}

  public load(refresh = false): void {
    if (this.pending || this.disposed) return;
    this.pending = true;
    this.current.update((state) => ({ ...state, status: 'loading', correlationReference: null }));
    this.subscriptions.add(
      defer(() => this.service.getResults({ order_term: true, active: true }, refresh))
        .pipe(
          take(1),
          throwIfEmpty(),
          map(({ refData }) => {
            const records = refData.filter(isUsableResultOption);
            if (refData.length && !records.length) throw new Error('No usable order terms');
            return records;
          }),
          finalize(() => {
            this.pending = false;
          }),
        )
        .subscribe({
          next: (records) =>
            this.current.set({
              status: records.length ? 'ready' : 'empty',
              records: records.map((record) => ({ ...record })),
              correlationReference: null,
            }),
          error: (error: unknown) => {
            const body: unknown = error instanceof HttpErrorResponse ? error.error : null;
            const problem = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
            const operationId = problem['operation_id'];
            this.current.update((state) => ({
              ...state,
              status: 'error',
              correlationReference: typeof operationId === 'string' && operationId.trim() ? operationId : null,
            }));
          },
        }),
    );
  }

  public dispose(): void {
    this.disposed = true;
    this.subscriptions.unsubscribe();
  }
}
