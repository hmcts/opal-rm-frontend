import { FormControl } from '@angular/forms';
import {
  casesApplicantBicSwiftValidator,
  casesApplicantBranchSortCodeValidator,
  casesApplicantIbanValidator,
  casesApplicantInternationalIdentifierRequiredValidator,
  casesApplicantNonUkAccountNumberValidator,
  casesApplicantUkAccountNumberValidator,
  casesApplicantUkSortCodeValidator,
} from './cases-applicant-bank.validator';
import { casesApplicantIndividualTrimRequiredValidator } from '../components/cases-applicant-individual-form/validators/cases-applicant-individual-trim-required.validator';

describe('CasesCreateCasefileApplicantBankValidator', () => {
  describe('casesApplicantUkSortCodeValidator', () => {
    it.each(['112233', '11-22-33'])('accepts the valid UK sort code %s', (value) => {
      expect(casesApplicantUkSortCodeValidator(new FormControl(value))).toBeNull();
    });

    it('returns ukSortCodePattern when the sort code contains letters', () => {
      expect(casesApplicantUkSortCodeValidator(new FormControl('11AB33'))).toEqual({
        ukSortCodePattern: true,
      });
    });

    it('returns ukSortCodePattern when an otherwise valid sort code is wrapped in whitespace', () => {
      expect(casesApplicantUkSortCodeValidator(new FormControl(' 11-22-33 '))).toEqual({
        ukSortCodePattern: true,
      });
    });

    it.each(['11223', '1122334'])('returns ukSortCodeLength when %s has the wrong number of digits', (value) => {
      expect(casesApplicantUkSortCodeValidator(new FormControl(value))).toEqual({
        ukSortCodeLength: true,
      });
    });

    it('returns ukSortCodePattern when six digits use a disallowed separator layout', () => {
      expect(casesApplicantUkSortCodeValidator(new FormControl('1-23-456'))).toEqual({
        ukSortCodePattern: true,
      });
    });
  });

  describe('casesApplicantNonUkAccountNumberValidator', () => {
    it.each(['NONUK123', 'ACC-123', 'A 1/2'])(
      'accepts the exact saved number %s on load and after reverting an edit',
      (original) => {
        const control = new FormControl(original, casesApplicantNonUkAccountNumberValidator(original));
        expect(control.valid).toBe(true);

        control.markAsDirty();
        control.setValue(original + '4');
        expect(control.errors).toEqual({ nonUkAccountNumberPattern: true });

        control.setValue(original);
        expect(control.valid).toBe(true);
      },
    );

    it.each([
      [null, 'NONUK123'],
      ['NONUK123', 'nonuk123'],
      [null, 'ACC-123'],
      ['ACC-123', 'ACC-124'],
      ['ACC-123', 'ACC123'],
      ['ACC-123', 'ACC-123 '],
    ])('rejects a new or changed non-numeric account number (%s to %s)', (original, value) => {
      expect(casesApplicantNonUkAccountNumberValidator(original)(new FormControl(value))).toEqual({
        nonUkAccountNumberPattern: true,
      });
    });

    it.each(['001234', '', null])('allows a saved number to be replaced or cleared (%s)', (value) => {
      expect(casesApplicantNonUkAccountNumberValidator('NONUK123')(new FormControl(value))).toBeNull();
    });
  });

  describe('casesApplicantUkAccountNumberValidator', () => {
    it.each(['123456', '1234567', '12345678'])('accepts the valid UK account number %s', (value) => {
      expect(casesApplicantUkAccountNumberValidator(new FormControl(value))).toBeNull();
    });

    it('returns ukAccountNumberPattern when the account number contains letters', () => {
      expect(casesApplicantUkAccountNumberValidator(new FormControl('12345A'))).toEqual({
        ukAccountNumberPattern: true,
      });
    });

    it('returns ukAccountNumberPattern when an otherwise valid account number is wrapped in whitespace', () => {
      expect(casesApplicantUkAccountNumberValidator(new FormControl(' 123456 '))).toEqual({
        ukAccountNumberPattern: true,
      });
    });

    it.each(['12345', '123456789'])('returns ukAccountNumberLength when %s is outside 6 to 8 digits', (value) => {
      expect(casesApplicantUkAccountNumberValidator(new FormControl(value))).toEqual({
        ukAccountNumberLength: true,
      });
    });
  });

  describe('casesApplicantBicSwiftValidator', () => {
    it.each(['', '   ', 'DEUTDEFF', 'DEUTDEFF500', 'deutdeff'])(
      'accepts the optional valid BIC or SWIFT value %j',
      (value) => {
        expect(casesApplicantBicSwiftValidator(new FormControl(value))).toBeNull();
      },
    );

    it.each(['DEUTDEFF5', 'DEUTDEFF50', 'DE1TDEFF', 'DEUT1EFF', 'DEUTDE-F'])(
      'rejects the structurally invalid BIC or SWIFT value %j',
      (value) => {
        expect(casesApplicantBicSwiftValidator(new FormControl(value))).toEqual({
          internationalIdentifierPattern: true,
        });
      },
    );

    it.each(['ABC1234', 'ABCDEF123456', 'ABCD-123'])('returns internationalIdentifierPattern for %j', (value) => {
      expect(casesApplicantBicSwiftValidator(new FormControl(value))).toEqual({
        internationalIdentifierPattern: true,
      });
    });

    it('returns internationalIdentifierPattern when an otherwise valid BIC or SWIFT value is wrapped in whitespace', () => {
      expect(casesApplicantBicSwiftValidator(new FormControl(' ABCD1234 '))).toEqual({
        internationalIdentifierPattern: true,
      });
    });
  });

  describe('casesApplicantIbanValidator', () => {
    it.each(['', '   ', 'GB82WEST12345698765432', 'DE89370400440532013000', 'gb82west12345698765432'])(
      'accepts the optional valid IBAN value %j',
      (value) => {
        expect(casesApplicantIbanValidator(new FormControl(value))).toBeNull();
      },
    );

    it.each([
      'A',
      'G182WEST12345698765432',
      'GBABWEST12345698765432',
      'ZZ82WEST12345698765432',
      'GB82WEST1234569876543',
      'GB82WEST123456987654321',
      'GB82WEST12345698765433',
      'GB82 WEST 1234',
      'A'.repeat(35),
      'GB82-WEST',
    ])('rejects the structurally invalid or checksum-invalid IBAN value %j', (value) => {
      expect(casesApplicantIbanValidator(new FormControl(value))).toEqual({
        internationalIdentifierPattern: true,
      });
    });

    it('returns internationalIdentifierPattern when an otherwise valid IBAN value is wrapped in whitespace', () => {
      expect(casesApplicantIbanValidator(new FormControl(' GB82WEST12345698765432 '))).toEqual({
        internationalIdentifierPattern: true,
      });
    });
  });

  describe('casesApplicantBranchSortCodeValidator', () => {
    it.each(['', '   ', '1', '123456789012'])('accepts the optional valid branch or sort code %j', (value) => {
      expect(casesApplicantBranchSortCodeValidator(new FormControl(value))).toBeNull();
    });

    it('returns branchSortCodePattern when the branch or sort code contains letters', () => {
      expect(casesApplicantBranchSortCodeValidator(new FormControl('123A'))).toEqual({
        branchSortCodePattern: true,
      });
    });

    it('returns branchSortCodePattern when an otherwise valid branch or sort code is wrapped in whitespace', () => {
      expect(casesApplicantBranchSortCodeValidator(new FormControl(' 123456 '))).toEqual({
        branchSortCodePattern: true,
      });
    });

    it('returns branchSortCodeLength when the branch or sort code exceeds 12 digits', () => {
      expect(casesApplicantBranchSortCodeValidator(new FormControl('1234567890123'))).toEqual({
        branchSortCodeLength: true,
      });
    });
  });

  describe('casesApplicantInternationalIdentifierRequiredValidator', () => {
    it('accepts a populated BIC or SWIFT control', () => {
      const ibanControl = new FormControl('');
      const validator = casesApplicantInternationalIdentifierRequiredValidator(ibanControl);

      expect(validator(new FormControl('ABCD1234'))).toBeNull();
    });

    it('accepts a populated IBAN control', () => {
      const ibanControl = new FormControl('GB82WEST12345698765432');
      const validator = casesApplicantInternationalIdentifierRequiredValidator(ibanControl);

      expect(validator(new FormControl(''))).toBeNull();
    });

    it('returns internationalIdentifierRequired on the BIC control when both identifiers are blank', () => {
      const ibanControl = new FormControl('   ');
      const validator = casesApplicantInternationalIdentifierRequiredValidator(ibanControl);

      expect(validator(new FormControl('   '))).toEqual({ internationalIdentifierRequired: true });
    });
  });

  describe('casesApplicantIndividualTrimRequiredValidator', () => {
    it('accepts text containing a non-whitespace character', () => {
      expect(casesApplicantIndividualTrimRequiredValidator(new FormControl(' Applicant '))).toBeNull();
    });

    it.each(['', '   ', null])('returns required for the blank value %j', (value) => {
      expect(casesApplicantIndividualTrimRequiredValidator(new FormControl(value))).toEqual({
        required: true,
      });
    });
  });
});
