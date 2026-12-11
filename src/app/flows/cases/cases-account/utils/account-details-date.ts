const dateParts = { day: '2-digit', month: 'long', year: 'numeric' } as const;
const calendarDate = new Intl.DateTimeFormat('en-GB', { ...dateParts, timeZone: 'UTC' });
const localDate = new Intl.DateTimeFormat('en-GB', dateParts);

export function accountDate(value: string | null | undefined): string | null {
  if (!value) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? calendarDate.format(new Date(value + 'T00:00:00Z'))
    : localDate.format(new Date(value));
}
