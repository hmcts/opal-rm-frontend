import type { ICasesDraftRow } from '../interfaces/cases-draft-row.interface';
import type { CasesDraftSortColumn } from '../types/cases-draft-sort-column.type';
import type { ICasesDraftNavigation } from '../interfaces/cases-draft-navigation.interface';

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function compareSequence(
  left: ICasesDraftRow['minorCreditorAccounts'],
  right: ICasesDraftRow['minorCreditorAccounts'],
): number {
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const compared = collator.compare(left[index].accountNumber, right[index].accountNumber);
    if (compared) return compared;
  }
  return left.length - right.length;
}

function compareDates(left: string, right: string): number {
  return Date.parse(left) - Date.parse(right);
}

function compareValues<T extends string | ICasesDraftRow['minorCreditorAccounts']>(
  left: T | null,
  right: T | null,
  compare: (left: T, right: T) => number,
  multiplier: number,
): number {
  if (!left?.length) return right?.length ? 1 : 0;
  if (!right?.length) return -1;
  return compare(left, right) * multiplier;
}

export function sortCasesDraftRows(
  rows: readonly ICasesDraftRow[],
  column: CasesDraftSortColumn,
  direction: ICasesDraftNavigation['direction'],
): ICasesDraftRow[] {
  if (direction === 'none') return [...rows];
  const multiplier = direction === 'ascending' ? 1 : -1;
  const compareText =
    column === 'created' || column === 'statusDate' || column === 'approved' ? compareDates : collator.compare;
  return [...rows].sort((left, right) => {
    const compared =
      column === 'minorCreditorAccounts'
        ? compareValues(left[column], right[column], compareSequence, multiplier)
        : compareValues(left[column], right[column], compareText, multiplier);
    return compared || left.id - right.id;
  });
}
