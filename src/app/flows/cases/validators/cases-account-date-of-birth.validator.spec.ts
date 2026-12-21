import { FormControl } from '@angular/forms';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { casesAccountDateOfBirthValidator } from './cases-account-date-of-birth.validator';

describe('account date of birth', () => {
  afterEach(() => vi.useRealTimers());

  it.each(['', null, '28/02/2024', '29/02/2024'])('accepts today and earlier: %s', (value) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 1, 29, 12));
    expect(casesAccountDateOfBirthValidator(new FormControl(value))).toBeNull();
  });

  it('rejects tomorrow', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 1, 29, 12));
    expect(casesAccountDateOfBirthValidator(new FormControl('01/03/2024'))).toEqual({
      invalidDateOfBirth: { value: '01/03/2024' },
    });
  });
});
