import { defer, map, Observable, take, throwIfEmpty } from 'rxjs';
import type { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import type { ICasesCreateCasefileOrderTermPage } from '../interfaces/cases-create-casefile-order-term-page.interface';
import { mapOrderTermParameters } from './cases-create-casefile-order-term-metadata';

/** Only malformed provider metadata invalidates a Result. Frequency and options depend on the case. */
export function readOrderTermDefinition(
  service: OpalMaintenanceService,
  resultId: string,
): Observable<ICasesCreateCasefileOrderTermPage> {
  return defer(() => {
    const handle = service.getResult(resultId);
    return handle.pipe(
      take(1),
      throwIfEmpty(),
      map((detail) => {
        try {
          if (
            detail?.result_id !== resultId ||
            typeof detail.result_title !== 'string' ||
            !detail.result_title.trim() ||
            typeof detail.result_parameters !== 'string'
          ) {
            throw new Error('Unusable order-term data');
          }
          return {
            resultId,
            title: detail.result_title.trim(),
            fields: mapOrderTermParameters(detail.result_parameters),
          };
        } catch (error) {
          service.evictResultIfCurrent(resultId, handle);
          throw error;
        }
      }),
    );
  });
}
